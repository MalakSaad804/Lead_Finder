"""Extract only named, eligible businesses with explicit contact:whatsapp tags.
Run against an independently downloaded ODbL .osm.pbf extract; never a live map API.
"""
import argparse
import json
import sys
import osmium

KEYS = ("name", "office", "amenity", "healthcare", "contact:whatsapp", "addr:country", "website", "contact:website",
        "addr:housenumber", "addr:street", "addr:full")

def eligible(tags):
    return bool(tags.get("name") and tags.get("contact:whatsapp") and (
        tags.get("office") == "estate_agent" or tags.get("amenity") in ("clinic", "doctors")
        or tags.get("healthcare") in ("clinic", "doctor")
    ))

class Contacts(osmium.SimpleHandler):
    def __init__(self, output):
        super().__init__()
        self.output = output
        self.count = 0

    def write(self, obj, kind, lat, lon, tags):
        self.output.write(json.dumps({"osmId": f"{kind}/{obj.id}", "latitude": lat,
                                     "longitude": lon, "tags": tags}, ensure_ascii=False) + "\n")
        self.count += 1

    def node(self, obj):
        tags = {key: obj.tags[key] for key in KEYS if key in obj.tags}
        if eligible(tags) and obj.location.valid():
            self.write(obj, "node", obj.location.lat, obj.location.lon, tags)

    def way(self, obj):
        tags = {key: obj.tags[key] for key in KEYS if key in obj.tags}
        if not eligible(tags):
            return
        # Use the mean of distinct available vertices as an approximate feature center.
        points = {(node.location.lat, node.location.lon) for node in obj.nodes if node.location.valid()}
        if points:
            self.write(obj, "way", sum(p[0] for p in points) / len(points),
                       sum(p[1] for p in points) / len(points), tags)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input")
    parser.add_argument("output")
    args = parser.parse_args()
    with open(args.output, "w", encoding="utf-8") as out:
        handler = Contacts(out)
        handler.apply_file(args.input, locations=True, idx="sparse_mem_array", filters=[osmium.filter.KeyFilter("contact:whatsapp")])
    print(f"Candidate contact features: {handler.count}", file=sys.stderr)
