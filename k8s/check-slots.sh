#!/usr/bin/env bash
kubectl exec mongo-0 -- sh -c 'mongosh "mongodb://$MONGO_APP_USERNAME:$MONGO_APP_PASSWORD@localhost:27017/amaken?replicaSet=rs0" --quiet --eval "
  const want = {};
  db.reservations.aggregate([{ \$group: { _id: \"\$date\", people: { \$sum: \"\$people\" } } }])
    .forEach(r => { want[r._id.toISOString()] = r.people; });
  let bad = 0;
  db.slots.find().forEach(s => {
    const w = want[s.start.toISOString()] || 0;
    if (w !== s.booked) { bad++; print(\"MISMATCH\", s.start.toISOString(), \"booked:\", s.booked, \"reservations:\", w); }
  });
  print(bad ? bad + \" mismatched slot(s)\" : \"all slots consistent\");
"'
