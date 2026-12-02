"""Impact estimation: which facilities / people fall inside flood zones, and which shelters stay usable."""
from typing import Dict, List, Optional, Sequence

from app.response.geo_utils import haversine_m
from app.response.routing import FloodZone


def estimate_impact(facilities: Sequence[Dict], zones: Sequence[FloodZone],
                    population_per_zone: Optional[Sequence[int]] = None) -> Dict:
    """
    facilities: [{name, category, latitude, longitude, capacity?}]
    population_per_zone: optional user/dataset-supplied population per zone (same order as zones).
    No population dataset is bundled, so people-exposed is only reported when it is supplied.
    """
    exposed, safe_shelters = [], []
    by_cat: Dict[str, int] = {}
    for f in facilities:
        hit = None
        for idx, z in enumerate(zones):
            d = haversine_m(f["latitude"], f["longitude"], z.lat, z.lon)
            if d <= z.radius_m:
                hit = {"zone_index": idx, "distance_to_zone_centre_m": round(d, 1)}
                break
        if hit:
            exposed.append({"name": f["name"], "category": f["category"], **hit})
            by_cat[f["category"]] = by_cat.get(f["category"], 0) + 1
        elif f["category"] == "shelter":
            safe_shelters.append({"name": f["name"], "capacity": f.get("capacity")})
    total_by_cat: Dict[str, int] = {}
    for f in facilities:
        total_by_cat[f["category"]] = total_by_cat.get(f["category"], 0) + 1
    out = {
        "facilities_total": len(facilities),
        "facilities_exposed": len(exposed),
        "exposed": exposed,
        "exposed_by_category": by_cat,
        "share_exposed_by_category": {c: round(by_cat.get(c, 0) / n, 3) for c, n in total_by_cat.items()},
        "usable_shelters": safe_shelters,
        "usable_shelter_capacity": sum((s["capacity"] or 0) for s in safe_shelters),
        "method": "Point-in-radius overlay on flood zones (PostGIS ST_DWithin equivalent)",
    }
    if population_per_zone is not None:
        out["population_exposed"] = int(sum(population_per_zone))
        out["population_note"] = "Supplied by caller; no population dataset is bundled."
    else:
        out["population_exposed"] = None
        out["population_note"] = "Not available: load a population layer (e.g. data.gov.in / WorldPop) to enable."
    return out
