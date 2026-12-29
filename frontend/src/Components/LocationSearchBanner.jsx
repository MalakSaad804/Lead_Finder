
import { useEffect, useState } from "react";

const WIKI = "https://en.wikipedia.org/w/api.php";
const DATA = "https://www.wikidata.org/w/api.php";
const COMMONS = "https://commons.wikimedia.org/w/api.php";

const cache = new Map();

const clean = value =>
  String(value || "")
    .replace(/[|#[\]{}]/g, " ")
    .trim()
    .slice(0, 120);

const values = (entity, prop) =>
  (entity?.claims?.[prop] || [])
    .filter(item => item.rank !== "deprecated")
    .map(item => item.mainsnak?.datavalue?.value)
    .filter(Boolean);

const label = entity =>
  entity?.labels?.en?.value || "";

const qid = value =>
  /^Q[1-9][0-9]*$/.test(value || "");

const plain = html =>
  new DOMParser()
    .parseFromString(String(html || ""), "text/html")
    .body.textContent
    .replace(/\s+/g, " ")
    .trim();

async function api(url, params, signal) {
  const query = new URLSearchParams({
    format: "json",
    origin: "*",
    ...params
  });

  const response = await fetch(url + "?" + query, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer"
  });

  if (!response.ok)
    throw new Error("Location media unavailable");

  const result = await response.json();

  if (result.error)
    throw new Error("Location media unavailable");

  return result;
}

async function pages(titles, signal) {
  const result = await api(WIKI, {
    action: "query",
    formatversion: "2",
    redirects: "1",
    prop: "pageprops",
    ppprop: "wikibase_item",
    titles: titles.join("|")
  }, signal);

  return (result.query?.pages || [])
    .map(page => page.pageprops?.wikibase_item)
    .filter(qid);
}

async function entities(ids, signal) {
  if (!ids.length) return {};

  const result = await api(DATA, {
    action: "wbgetentities",
    ids: [...new Set(ids)].join("|"),
    props: "claims|labels",
    languages: "en"
  }, signal);

  return result.entities || {};
}

function trusted(url, hostname) {
  try {
    const u = new URL(url);

    return (
      u.protocol === "https:" &&
      u.hostname === hostname &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}

async function photo(entity, caption, signal) {
  const files = values(entity, "P18")
    .filter(file =>
      typeof file === "string" &&
      /\.(jpe?g|png|webp)$/i.test(file) &&
      !/(^|[\s_-])(flag|logo|locator map|coat of arms|map of)([\s_.-]|$)/i.test(file)
    )
    .slice(0, 3);

  if (!files.length) return null;

  const result = await api(COMMONS, {
    action: "query",
    formatversion: "2",
    titles: files.map(file => "File:" + file).join("|"),
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "1280"
  }, signal);

  for (const page of (result.query?.pages || [])) {
    const info = page.imageinfo?.[0];

    if (
      !info ||
      (!trusted(info.thumburl, "upload.wikimedia.org") && !trusted(info.thumburl, "thumb.wikimedia.org")) ||
      !trusted(info.descriptionurl, "commons.wikimedia.org") ||
      !/^image\/(jpeg|png|webp)$/.test(info.mime || "")
    ) continue;

    const meta = info.extmetadata || {};

    const license = plain(meta.LicenseShortName?.value);

    const author = plain(
      meta.Attribution?.value ||
      meta.Artist?.value ||
      meta.Credit?.value
    );

    const publicDomain =
      /^(public domain|cc0(?: 1\.0)?)$/i.test(license);

    const cc =
      /^CC BY(?:-SA)? [0-9.]+(?: [a-z ]+)?$/i.test(license);

    const licenseUrl =
      String(meta.LicenseUrl?.value || "")
        .replace(/^http:/i, "https:");

    if (
      (!cc && !publicDomain) ||
      plain(meta.Restrictions?.value)
    ) continue;

    if (
      cc &&
      (!author || !trusted(licenseUrl, "creativecommons.org"))
    ) continue;

    return {
      url: info.thumburl,
      source: info.descriptionurl,
      title: page.title.replace(/^File:/, ""),
      author,
      license,
      licenseUrl: trusted(licenseUrl, "creativecommons.org")
        ? licenseUrl
        : info.descriptionurl,
      caption
    };
  }

  return null;
}

async function findPhoto(country, city, signal) {
  const [countryIds, cityIds] = await Promise.all([
    pages([country], signal),

    city
      ? pages([
          city,
          city + ", " + country,
          city + " (" + country + ")"
        ], signal)
      : Promise.resolve([])
  ]);

  const countryId = countryIds[0];

  if (!countryId) return null;

  const records = await entities(
    [countryId, ...cityIds],
    signal
  );

  const countryEntity = records[countryId];

  const matching = [...new Set(cityIds)]
    .map(id => records[id])
    .filter(entity =>
      entity &&
      entity.id !== countryId &&
      values(entity, "P17").some(
        value => value.id === countryId
      ) &&
      values(entity, "P625").length > 0 &&
      (
        label(entity).toLowerCase() === city.toLowerCase() ||
        label(entity).toLowerCase().startsWith(
          city.toLowerCase() + ","
        )
      ) &&
      !values(entity, "P31").some(value =>
        ["Q35657", "Q6256", "Q7275", "Q82794"].includes(value.id)
      )
    );

  if (matching.length === 1) {
    const found = await photo(
      matching[0],
      label(matching[0]) + ", " + country,
      signal
    );

    if (found) return found;
  }

  const capitalId = values(countryEntity, "P36")
    .map(value => value.id)
    .find(qid);

  if (capitalId) {
    const capital =
      (await entities([capitalId], signal))[capitalId];

    if (capital) {
      const found = await photo(
        capital,
        label(capital) + ", " + country + " - country preview",
        signal
      );

      if (found) return found;
    }
  }

  return photo(
    countryEntity,
    country + " - country preview",
    signal
  );
}

export default function LocationSearchBanner({
  country,
  city,
  children
}) {
  country = clean(country);
  city = clean(city);

  const key = country + "|" + city;

  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!country) return;

    const controller = new AbortController();

    const saved = cache.get(key);

    if (saved) {
      setResult({ key, photo: saved });
      return () => controller.abort();
    }

    let timeout;

    const debounce = setTimeout(async () => {
      timeout = setTimeout(
        () => controller.abort(),
        20000
      );

      try {
        const found = await findPhoto(
          country,
          city,
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (found) {
          if (cache.size >= 60)
            cache.delete(cache.keys().next().value);

          cache.set(key, found);
        }

        setResult({ key, photo: found });

      } catch {
        if (!controller.signal.aborted)
          setResult({ key, photo: null });

      } finally {
        clearTimeout(timeout);
      }
    }, 450);

    return () => {
      clearTimeout(debounce);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [country, city, key]);

  const current =
    country && result?.key === key
      ? result.photo
      : null;

  const location =
    [city, country].filter(Boolean).join(", ");

  return (
    <div className="lf-location-banner">

      <div
        className="lf-location-scene" style={current ? { "--lf-location-photo": "url(" + JSON.stringify(current.url) + ")" } : undefined}
        aria-hidden="true"
      >
        {current && (
          <img
            key={current.url}
            src={current.url}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => {
              cache.delete(key);

              setResult(previous =>
                previous?.key === key
                  ? { key, photo: null }
                  : previous
              );
            }}
          />
        )}

        <div className="lf-location-shade"/>
      </div>

      <div className="lf-location-caption">
        <div>
          <span>Search destination</span>

          <strong>
            {location || "Explore businesses worldwide"}
          </strong>
        </div>

        {current && <small>{current.caption}</small>}
      </div>

      {children}

      {current && (
        <div className="lf-location-credit">
          Photo:{" "}
          <a
            href={current.source}
            target="_blank"
            rel="noreferrer"
          >
            {current.title}
          </a>

          {current.author && <> ? {current.author}</>}

          {" ? "}
          <a
            href={current.licenseUrl}
            target="_blank"
            rel="noreferrer"
          >
            {current.license}
          </a>

          {" ? Cropped for display"}
        </div>
      )}

    </div>
  );
}

