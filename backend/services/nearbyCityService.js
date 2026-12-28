const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const axios = require("axios");
const City = require("../models/City");

const clean = s => String(s || "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu,"")
    .trim()
    .toLowerCase()
    .replace(/\s+/g," ");

const ISO = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");

const names = new Intl.DisplayNames(["en"],{type:"region"});

const countryCodes = new Map(
    ISO.flatMap(code=>[
        [clean(names.of(code)),code],
        [clean(code),code]
    ])
);

for(const [name,code] of Object.entries({
    "USA":"US",
    "United States of America":"US",
    "UK":"GB",
    "UAE":"AE",
    "Turkey":"TR",
    "Czech Republic":"CZ",
    "South Korea":"KR",
    "North Korea":"KP",
    "Vietnam":"VN",
    "Ivory Coast":"CI"
})) countryCodes.set(clean(name),code);

const countryInfo = country =>
    countryCodes.get(clean(country)) || null;

const radians = n => n*Math.PI/180;

const valid = p =>
    p &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude) &&
    Math.abs(p.latitude)<=90 &&
    Math.abs(p.longitude)<=180;

function distance(a,b){

    const h =
        Math.sin(radians(b.latitude-a.latitude)/2)**2 +
        Math.cos(radians(a.latitude)) *
        Math.cos(radians(b.latitude)) *
        Math.sin(radians(b.longitude-a.longitude)/2)**2;

    return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}

function parsePoint(value){

    const num="([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?)";

    const m=String(value||"").trim().match(
        new RegExp(
            "^(?:<[^>]+>\\s*|SRID=4326;\\s*)?POINT\\s*\\(\\s*"+
            num+"\\s+"+num+"\\s*\\)$","i"
        )
    );

    const p=m?{
        longitude:Number(m[1]),
        latitude:Number(m[2])
    }:null;

    return valid(p)?p:null;
}

async function readCountry(code){

    const file=path.join(
        __dirname,
        "../datasets/cities500.txt"
    );

    if(!fs.existsSync(file)) return [];

    const rows=[];

    const reader=readline.createInterface({
        input:fs.createReadStream(file,{encoding:"utf8"}),
        crlfDelay:Infinity
    });

    for await(const line of reader){

        const c=line.split("\t");

        if(
            c.length<19 ||
            c[8]!==code ||
            c[6]!=="P" ||
            ["PPLH","PPLQ","PPLW"].includes(c[7])
        ) continue;

        const p={
            id:c[0],
            name:c[1],
            ascii:c[2],
            aliases:c[3],
            latitude:Number(c[4]),
            longitude:Number(c[5]),
            kind:c[7],
            population:Number(c[14])||0
        };

        if(p.name && valid(p)) rows.push(p);
    }

    return rows;
}

function resolve(rows,city){

    const key=clean(city);

    const direct=rows.filter(p=>
        [p.name,p.ascii].some(n=>clean(n)===key)
    );

    const matches=direct.length
        ? direct
        : rows.filter(p=>
            String(p.aliases||"").split(",")
            .some(n=>clean(n)===key)
        );

    if(!matches.length) return {
        origin:null,
        ambiguous:false
    };

    matches.sort(
        (a,b)=>(b.population||0)-(a.population||0)
    );

    const origin=matches[0];

    return {
        origin,
        ambiguous:matches.some(p=>distance(origin,p)>3)
    };
}

async function wikiOrigin(code,city){

    const query=[
        "PREFIX wd: <http://www.wikidata.org/entity/>",
        "PREFIX wdt: <http://www.wikidata.org/prop/direct/>",
        "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>",
        "PREFIX skos: <http://www.w3.org/2004/02/skos/core#>",
        "SELECT DISTINCT ?place ?coord WHERE {",
        "?country wdt:P297 "+JSON.stringify(code)+".",
        "?place (rdfs:label|skos:altLabel) "+JSON.stringify(city)+"@en;",
        "wdt:P17 ?country; wdt:P625 ?coord; wdt:P31/wdt:P279* wd:Q486972.",
        "} LIMIT 5"
    ].join("\n");

    const r=await axios.get(
        "https://query-next.wikidata.org/sparql",
        {
            params:{query},
            timeout:18000,
            headers:{
                Accept:"application/sparql-results+json",
                "User-Agent":"LeadFinder/1.0 (public city discovery)"
            }
        }
    );

    const entries=r.data?.results?.bindings||[];

    const ids=new Set(
        entries.map(e=>e.place?.value).filter(Boolean)
    );

    if(ids.size>1) return {
        origin:null,
        ambiguous:true
    };

    const points=entries
        .map(e=>parsePoint(e.coord?.value))
        .filter(Boolean);

    const origin=points[0]||null;

    return {
        origin,
        ambiguous:origin
            ? points.some(p=>distance(origin,p)>3)
            : false
    };
}

async function nearbyCities(country,city){

    const code=countryInfo(country);

    if(!code) return {
        cities:[],
        note:"Country code unavailable. Exact search preserved."
    };

    try {

        let rows=await readCountry(code);

        let {origin,ambiguous}=resolve(rows,city);
        if (
            code === "US" &&
            ["new york","new york city","nyc"].includes(clean(city))
        ) {

            const nyc = rows.find(
                p => String(p.id) === "5128581"
            );

            if (valid(nyc)) {
                origin = nyc;
                ambiguous = false;
            }
        }


        const base={countryCode:code,enabled:true};

        if(!origin&&!ambiguous){

            const escaped=city.replace(
                /[.*+?$^{}()|[\]\\]/g,"\\$&"
            );

            const db=await City.find({
                ...base,
                name:{$regex:"^"+escaped+"$",$options:"i"}
            })
            .select("name latitude longitude population")
            .limit(10)
            .lean();

            ({origin,ambiguous}=resolve(db.filter(valid),city));
        }

        if(!origin&&!ambiguous){

            ({origin,ambiguous}=await wikiOrigin(code,city));
        }

        if(ambiguous) return {
            cities:[],
            note:"Multiple locations have this city name. Exact search preserved; choose a more specific location."
        };

        if(!valid(origin)) return {
            cities:[],
            note:"City not found in geographic sources. Exact search preserved."
        };

        if(!rows.length){

            rows=await City.find({
                ...base,
                latitude:{
                    $gte:origin.latitude-0.55,
                    $lte:origin.latitude+0.55
                }
            })
            .select("name latitude longitude population")
            .limit(1500)
            .lean();
        }

        const options=rows
            .filter(p=>
                valid(p) &&
                clean(p.name)!==clean(city) &&
                (origin.id==null||p.id!==origin.id) &&
                p.kind!=="PPLX"
            )
            .map(p=>({...p,distance:distance(origin,p)}))
            .filter(p=>p.distance<=60&&p.distance>0.5);

        const tier=p=>p.population>=50000?2:p.population>=10000?1:0;
        options.sort((a,b)=>tier(b)-tier(a)||a.distance-b.distance);

        const found=[];

        for(const p of options){

            if(found.some(x=>clean(x)===clean(p.name))) continue;

            const same=rows.filter(
                x=>clean(x.name)===clean(p.name)
            );

            if(same.some(x=>distance(x,p)>3)) continue;

            found.push(p.name);

            if(found.length===2) break;
        }

        return {
            cities:found,
            note:found.length
                ? "Nearby search (GeoNames city data): "+found.join(", ")
                : "No eligible nearby catalog cities within 60 km."
        };

    }catch(e){

        console.log("[Nearby Cities]",e.code||e.message);

        return {
            cities:[],
            note:"Geographic lookup unavailable. Exact search preserved."
        };
    }
}

// Worldwide free city catalog.
const cityCatalogCache = new Map();
const cityCatalogPending = new Map();

async function getFreeCityCatalog(country) {
    const code = countryInfo(country);
    if (!code) return [];

    if (cityCatalogCache.has(code)) {
        const cities = cityCatalogCache.get(code);
        cityCatalogCache.delete(code);
        cityCatalogCache.set(code,cities);
        return cities;
    }

    if (cityCatalogPending.has(code)) {
        return cityCatalogPending.get(code);
    }

    if (cityCatalogPending.size >= 2) {
        throw Error("City catalog busy");
    }

    const task = (async () => {
        const rows = await readCountry(code);
        const unique = new Map();

        for (const row of rows) {
            const key = clean(row.name);
            const old = unique.get(key);

            if (!key || (old && old.population >= row.population)) continue;

            unique.set(key,{
                name:row.name,
                population:row.population
            });
        }

        const cities = [...unique.values()].sort(
            (a,b)=>a.name.localeCompare(b.name)
        );

        if (cities.length) {
            if (cityCatalogCache.size >= 6) {
                cityCatalogCache.delete(cityCatalogCache.keys().next().value);
            }

            cityCatalogCache.set(code,cities);
        }

        return cities;
    })().finally(()=>cityCatalogPending.delete(code));

    cityCatalogPending.set(code,task);
    return task;
}

module.exports={
    getFreeCityCatalog,
    countryInfo,
    nearbyCities,
    distance,
    parsePoint
};
