import json,sys
D=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
def sch(days,a,b,weeks=None,**kw):
    out=[]
    for d in days:
        r={"dayOfWeek":D[d],"startTime":a,"endTime":b}
        if weeks: r["weeksOfMonth"]=weeks
        r.update(kw); out.append(r)
    return out
L=[]
def site(i,name,typ,services,a1,city,zipc,lat,lon,ph,scheds,features,lang=None,exc=None,notes=None,notesEs=None,upd="2026-12-01"):
    r={"locationId":1000+i,"locationName":name,"address1":a1,"city":city,"state":"CA","zipCode":zipc,"latitude":lat,"longitude":lon,
       "phone":ph,"services":services,"locationType":typ,"features":features,"languages":lang or ["English"],"schedules":scheds,"lastUpdated":upd+"T17:00:00Z","isActive":True}
    if exc: r["exceptions"]=exc
    if notes: r["notes"]=notes; r["notesEs"]=notesEs
    L.append(r)
FD=["Food Distribution"]; ML=["Hot/Cold Meal Program"]
site(1,"Watsonville Community Pantry","Pantry",FD+["Diapers"],"215 Main St","Watsonville","95076",36.912,-121.756,"831-555-0142",sch([1,3,5],"9:00 AM","1:00 PM"),["No ID Required","Bring Your Own Bags","Walk Up"],["English","Spanish"],
     exc=[{"date":"2026-12-25","isClosed":True,"note":"Closed for Christmas","noteEs":"Cerrado por Navidad"},{"date":"2027-01-01","isClosed":True,"note":"Closed for New Year's Day","noteEs":"Cerrado por Año Nuevo"}])
site(2,"Pajaro Valley Produce Drop","Mobile Produce",FD,"2601 E Lake Ave (Fairgrounds lot)","Watsonville","95076",36.925,-121.743,"831-555-0188",sch([4],"10:00","12:00",weeks="2nd & 4th"),["Drive Through","No ID Required","Santa Cruz County Residents"],["English","Spanish"],upd="2026-11-30")
site(3,"Freedom Family Market","Pantry",FD,"60 Airport Blvd","Freedom","95019",36.934,-121.787,"831-555-0117",sch([2,4],"14:00","17:00"),["No ID Required","Bring Your Own Bags"],["English","Spanish"],upd="2026-12-02")
site(4,"Live Oak Neighborhood Pantry","Pantry",FD+["Diapers"],"1740 17th Ave","Santa Cruz","95062",36.978,-121.983,"831-555-0163",sch([4],"09:00","12:00")+sch([6],"09:00","11:00",weeks="1st"),["No ID Required","Bring Your Own Bags","Walk Up"])
site(5,"Downtown Community Meal","Meal Site",ML,"115 Cedar St","Santa Cruz","95060",36.973,-122.027,"831-555-0101",sch(range(7),"11:30","13:00"),["No ID Required","Seated Meal","Walk Up"],upd="2026-12-03",
     exc=[{"date":"2026-12-24","isClosed":False,"startTime":"11:00","endTime":"12:00","note":"Early close for Christmas Eve","noteEs":"Cierre temprano por Nochebuena"}])
site(6,"Westside Senior Brown Bag","Senior",FD,"301 Bay St","Santa Cruz","95060",36.962,-122.040,"831-555-0129",sch([1,3],"10:00","11:30"),["Seniors 60+","Santa Cruz County Residents","Walk Up"],upd="2026-11-28")
site(7,"Capitola Village Pantry","Pantry",FD,"420 Capitola Ave","Capitola","95010",36.977,-121.954,"831-555-0175",sch([1,4],"15:00","18:00"),["No ID Required","Bring Your Own Bags"])
site(8,"Aptos Community Pantry","Pantry",FD,"7975 Soquel Dr","Aptos","95003",36.976,-121.900,"831-555-0136",sch([2],"10:00","13:00")+sch([4],"10:00","12:00"),["No ID Required","Bring Your Own Bags","Walk Up"],upd="2026-11-30")
site(9,"Scotts Valley Food Share","Pantry",FD,"5 Victor Sq","Scotts Valley","95066",37.050,-122.013,"831-555-0154",sch([3],"16:00","18:00")+sch([6],"10:00","12:00",weeks="Last"),["No ID Required","Bring Your Own Bags","Proof of Address"],upd="2026-11-29")
site(10,"Felton Mountain Pantry","Pantry",FD,"6191 Hwy 9","Felton","95018",37.052,-122.073,"831-555-0193",sch([4],"13:00","16:00"),["No ID Required","Bring Your Own Bags"])
site(11,"Boulder Creek Produce Drop","Mobile Produce",FD,"13200 Central Ave","Boulder Creek","95006",37.126,-122.121,"831-555-0147",sch([5],"11:00","13:00",weeks="1st & 3rd"),["Drive Through","No ID Required","Santa Cruz County Residents"],upd="2026-11-27")
site(12,"Corralitos Kids Pantry","Kids",FD+["Diapers"],"1 Green Valley Rd (Green Valley School)","Watsonville","95076",36.989,-121.806,"831-555-0111",sch([4],"14:30","16:00",effectiveEndDate="2027-06-10"),["Children Under 18","No ID Required"],["English","Spanish"],upd="2026-12-02",
     notes="Runs during the school year.",notesEs="Funciona durante el año escolar.")
site(13,"Watsonville Evening Meal","Meal Site",ML,"34 Rodriguez St","Watsonville","95076",36.909,-121.759,"831-555-0158",sch([1,2,3,4,5],"17:00","18:30"),["No ID Required","Seated Meal","Walk Up"],["English","Spanish"],upd="2026-12-02")
site(14,"Davenport Coast Pantry","Pantry",FD,"450 Hwy 1","Davenport","95017",37.012,-122.192,"831-555-0170",sch([4],"11:00","13:00"),["No ID Required","Walk Up"],upd="2026-11-30")
site(15,"Ben Lomond Senior Lunch","Senior",ML,"9400 Mill St","Ben Lomond","95005",37.089,-122.086,"831-555-0124",sch([2,4],"12:00","13:00"),["Seniors 60+","Seated Meal","Call for Appointment"],upd="2026-12-01")
site(16,"Soquel Diaper Bank","Pantry",["Diapers"],"4800 Soquel Dr","Soquel","95073",36.988,-121.957,"831-555-0109",sch([3],"15:00","17:00",weeks="2nd"),["Children Under 18","No ID Required"],["English","Spanish"],upd="2026-12-01")
# deliberately bad records the mapper must skip
L.append({"locationId":9001,"locationName":"Test record: no coordinates","schedules":sch([1],"9:00","10:00"),"services":FD})
L.append({"locationId":9002,"locationName":"Test record: inactive","latitude":36.97,"longitude":-122.0,"schedules":sch([1],"9:00","10:00"),"isActive":False})
L.append({"locationId":9003,"locationName":"Test record: unreadable hours","latitude":36.97,"longitude":-122.0,"schedules":[{"dayOfWeek":"Funday","startTime":"late","endTime":"later"}]})
json.dump({"_comment":"SAMPLE DATA in an ASSUMED AccessFood shape. Not real sites, hours or phone numbers.","regionId":75,"generatedAt":"2026-12-12T08:00:00Z","locations":L},open(sys.argv[1],"w"),indent=1)
print(len(L))
