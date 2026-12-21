# Generates src/core/mock/vivery-sample.json: SAMPLE data in Vivery's real API
# shape (/api/public/location + /api/public/locationservices). Not real sites,
# hours or phone numbers. Usage: python3 -I scripts/mock.py src/core/mock/vivery-sample.json
import json, sys
ORD = {1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th"}
D = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
NET = [{"NetworkId": 75, "NetworkName": "Second Harvest Food Bank Santa Cruz County", "ExternalID": "", "ApprovedInd": "True"}]

def t12(hhmm, space):
    h, m = map(int, hhmm.split(":"))
    ap = "AM" if h < 12 else "PM"
    h = h % 12 or 12
    return f"{h}:{m:02d}{' ' if space else ''}{ap}"

def sch(days, a, b, weeks=None, space=False):
    out = []
    for d in days:
        for w in (weeks or [None]):
            out.append({"Day": D[d], "OpenTime": t12(a, space), "CloseTime": t12(b, space),
                        "Frequency": ORD[w] if w else "", "FrequencyType": "Day of Month" if w else "Every Week", "Notes": ""})
    return out

def special(date, closed, note, a=None, b=None):
    return {"SpecialDate": date, "ClosedInd": "Closed" if closed else "Open",
            "OpenTime": t12(a, False) if a else "", "CloseTime": t12(b, False) if b else "", "Notes": note}

LOC, PROG = [], []
pid = [5000]

def site(i, name, a1, city, zipc, lat, lon, ph, programs, features=None, upd="2026-12-01", loc_sched=None, notes=""):
    lid = 1000 + i
    LOC.append({"LocationId": lid, "LocationName": name, "Notes": notes, "Address1": a1, "Address2": "", "City": city, "State": "CA",
                "ZipCode": zipc, "Country": "US", "Phone": ph, "Website": "", "LocationFeatures": features or [], "ActiveInd": True,
                "Latitude": lat, "Longitude": lon, "FreshnessDate": upd, "LastUpdated": upd + "T17:00:00Z",
                "LocationSchedules": loc_sched or [], "LocationSpecialHours": [],
                "LocationServices": [{"LocationServiceId": 0, "LocationServiceName": p["name"], "CategoryName": p.get("cat", "Food Program"),
                                      "FoodCategoryName": p.get("food", "")} for p in programs],
                "Networks": NET})
    for p in programs:
        pid[0] += 1
        PROG.append({"LocationServiceId": pid[0], "LocationServiceName": p["name"], "LocationId": lid, "Notes": p.get("notes", ""),
                     "ActiveInd": True, "CategoryName": p.get("cat", "Food Program"), "FoodCategoryName": p.get("food", ""),
                     "LocationServiceSchedules": p.get("hours", []), "LocationServiceSpecialHours": p.get("special", []),
                     "LocationServiceFoodProgramFeatures": p.get("features", []), "LocationServiceItemsOffered": p.get("items", []),
                     "LocationServiceLanguagesSpoken": p.get("lang", ["English"]), "ProgramQualifications": p.get("quals", ""),
                     "ProgramAudience": {"Audience": "Only these groups" if p.get("only") else "", "AudienceGroups": p.get("only", []),
                                         "AudienceSpecialNote": p.get("who", "")}, "Networks": NET})

FD, ML = "Food Distribution", "Hot/Cold Meal Program"
ES = ["English", "Spanish"]
site(1, "Watsonville Community Pantry", "215 Main St", "Watsonville", "95076", 36.912, -121.756, "831-555-0142",
     [dict(name="Pantry", food=FD, hours=sch([1, 3, 5], "9:00", "13:00"), quals="<p>No ID required. All are welcome.</p>", features=["Accepts Walk-Ins", "Grocery / Client Choice"],
           items=["Fruits & Vegetables", "Diapers"], lang=ES,
           special=[special("2026-12-25", True, "Closed for Christmas"), special("2027-01-01", True, "Closed for New Year's Day")])])
site(2, "Pajaro Valley Produce Drop", "2601 E Lake Ave (Fairgrounds lot)", "Watsonville", "95076", 36.925, -121.743, "831-555-0188",
     [dict(name="Mobile Produce", food="Pop-Up/Mobile Resource", hours=sch([4], "10:00", "12:00", weeks=[2, 4]),
           features=["Curbside Pickup / Drive Through"], lang=ES)], upd="2026-11-30")
site(3, "Freedom Family Market", "60 Airport Blvd", "Freedom", "95019", 36.934, -121.787, "831-555-0117",
     [dict(name="Family Market", food=FD, hours=sch([2, 4], "14:00", "17:00"), lang=ES)], upd="2026-12-02")
site(4, "Live Oak Neighborhood Pantry", "1740 17th Ave", "Santa Cruz", "95062", 36.978, -121.983, "831-555-0163",
     [dict(name="Pantry", food=FD, hours=sch([4], "9:00", "12:00") + sch([6], "9:00", "11:00", weeks=[1]),
           features=["Accepts Walk-Ins"], items=["Diapers"])])
site(5, "Downtown Community Meal", "115 Cedar St", "Santa Cruz", "95060", 36.973, -122.027, "831-555-0101",
     [dict(name="Community Lunch", food=ML, hours=sch(range(7), "11:30", "13:00"), features=["Accepts Walk-Ins"], items=["Sit Down Meals"],
           special=[special("2026-12-24", False, "Early close for Christmas Eve", "11:00", "12:00")])], upd="2026-12-03")
site(6, "Westside Senior Brown Bag", "301 Bay St", "Santa Cruz", "95060", 36.962, -122.040, "831-555-0129",
     [dict(name="Senior Brown Bag", food=FD, hours=sch([1, 3], "10:00", "11:30"), features=["Accepts Walk-Ins"])], upd="2026-11-28")
site(7, "Capitola Village Pantry", "420 Capitola Ave", "Capitola", "95010", 36.977, -121.954, "831-555-0175",
     [dict(name="Pantry", food=FD, hours=sch([1, 4], "15:00", "18:00"))])
site(8, "Aptos Community Pantry", "7975 Soquel Dr", "Aptos", "95003", 36.976, -121.900, "831-555-0136",
     [dict(name="Pantry", food=FD, hours=sch([2], "10:00", "13:00") + sch([4], "10:00", "12:00"), features=["Accepts Walk-Ins"])],
     upd="2026-11-30")
site(9, "Scotts Valley Food Share", "5 Victor Sq", "Scotts Valley", "95066", 37.050, -122.013, "831-555-0154",
     [dict(name="Food Share", food=FD, hours=sch([3], "16:00", "18:00") + sch([6], "10:00", "12:00", weeks=[4]))], upd="2026-11-29")
site(10, "Felton Mountain Pantry", "6191 Hwy 9", "Felton", "95018", 37.052, -122.073, "831-555-0193",
     [dict(name="Pantry", food=FD, hours=sch([4], "13:00", "16:00"))])
site(11, "Boulder Creek Produce Drop", "13200 Central Ave", "Boulder Creek", "95006", 37.126, -122.121, "831-555-0147",
     [dict(name="Mobile Produce", food="Pop-Up/Mobile Resource", hours=sch([5], "11:00", "13:00", weeks=[1, 3]),
           features=["Curbside Pickup / Drive Through"])], upd="2026-11-27")
site(12, "Corralitos Kids Pantry", "1 Green Valley Rd (Green Valley School)", "Watsonville", "95076", 36.989, -121.806, "831-555-0111",
     [dict(name="Kids Pantry", food=FD, hours=sch([4], "14:30", "16:00"), items=["Diapers"], lang=ES, only=["Children / Youth"],
           notes="Runs during the school year.")], upd="2026-12-02")
site(13, "Watsonville Evening Meal", "34 Rodriguez St", "Watsonville", "95076", 36.909, -121.759, "831-555-0158",
     [dict(name="Evening Meal", food=ML, hours=sch([1, 2, 3, 4, 5], "17:00", "18:30"), features=["Accepts Walk-Ins"],
           items=["Sit Down Meals"], lang=ES)], upd="2026-12-02")
# No program hours: the location's own hours are used (note the "11:00 AM" location time format).
site(14, "Davenport Coast Pantry", "450 Hwy 1", "Davenport", "95017", 37.012, -122.192, "831-555-0170",
     [dict(name="Pantry", food=FD, features=["Accepts Walk-Ins"])], upd="2026-11-30", loc_sched=sch([4], "11:00", "13:00", space=True))
site(15, "Ben Lomond Senior Lunch", "9400 Mill St", "Ben Lomond", "95005", 37.089, -122.086, "831-555-0124",
     [dict(name="Senior Lunch", food=ML, hours=sch([2, 4], "12:00", "13:00"), features=["Reservations"], items=["Sit Down Meals"],
           only=["Older Adults / Seniors"], who="Santa Cruz County residents 60+")],
     upd="2026-12-01")
site(16, "Soquel Diaper Bank", "4800 Soquel Dr", "Soquel", "95073", 36.988, -121.957, "831-555-0109",
     [dict(name="Diaper Distribution", cat="Distribution of Non-Food Items", hours=sch([3], "15:00", "17:00", weeks=[2]),
           items=["Diapers"], lang=ES)], upd="2026-12-01")
site(17, "La Selva Beach Pantry", "314 Estrella Ave", "La Selva Beach", "95076", 36.936, -121.864, "831-555-0182",
     [dict(name="Pantry", food=FD, hours=[{"Day": "", "OpenTime": "", "CloseTime": "", "Frequency": "", "FrequencyType": "Contact For Hours",
                                            "Notes": "Call for Hours"}])])
site(18, "Bonny Doon Pantry", "100 Pine Flat Rd", "Bonny Doon", "95060", 37.04, -122.15, "831-555-0185",
     [dict(name="Pantry", food=FD, hours=[{"Day": "Tuesday", "OpenTime": "10:00AM", "CloseTime": "12:00PM", "Frequency": "", "FrequencyType": "Every Other Week", "Notes": ""}])])

# Deliberately bad records the mapper must skip.
def bad(lid, name, **kw):
    r = {"LocationId": lid, "LocationName": name, "ActiveInd": True, "Latitude": 36.97, "Longitude": -122.0,
         "LocationSchedules": sch([1], "9:00", "10:00", space=True), "Networks": NET}
    r.update(kw); LOC.append(r)
bad(9001, "Test record: no coordinates", Latitude=None, Longitude=None)
bad(9002, "Test record: inactive", ActiveInd=False)
bad(9003, "Test record: unapproved", Networks=[dict(NET[0], ApprovedInd="False")])

json.dump({"_comment": "SAMPLE DATA in Vivery's API shape. Not real sites, hours or phone numbers.",
           "fetchedAt": "2026-12-12T08:00:00Z", "locations": LOC, "programs": PROG}, open(sys.argv[1], "w"), indent=1)
print(len(LOC), len(PROG))
