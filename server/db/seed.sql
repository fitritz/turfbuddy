INSERT INTO venues (id, name, sport, sport_type, price, rating, location, away_distance, amenities)
VALUES
  ('arena-a', 'Arena A', '5v5 Football', 'football', 999, 4.8, 'Sector 62, Noida', '2.1 km', '["Floodlights", "Parking", "Changing Room"]'::jsonb),
  ('court-b', 'Court B', 'Box Cricket', 'cricket', 799, 4.6, 'Indiranagar, Bengaluru', '1.4 km', '["Cafe", "Drinking Water", "Wi-Fi"]'::jsonb),
  ('pitch-c', 'Pitch C', 'Multi-Sport', 'multi', 899, 4.7, 'Baner, Pune', '3.8 km', '["Shower", "First Aid", "Music"]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  sport = EXCLUDED.sport,
  sport_type = EXCLUDED.sport_type,
  price = EXCLUDED.price,
  rating = EXCLUDED.rating,
  location = EXCLUDED.location,
  away_distance = EXCLUDED.away_distance,
  amenities = EXCLUDED.amenities;

INSERT INTO slot_templates (period, slot_label, sort_order)
VALUES
  ('morning', '06:00 AM', 1),
  ('morning', '07:00 AM', 2),
  ('morning', '08:00 AM', 3),
  ('morning', '09:00 AM', 4),
  ('afternoon', '12:00 PM', 5),
  ('afternoon', '01:00 PM', 6),
  ('afternoon', '02:00 PM', 7),
  ('afternoon', '03:00 PM', 8),
  ('evening', '05:00 PM', 9),
  ('evening', '06:00 PM', 10),
  ('evening', '07:00 PM', 11),
  ('evening', '08:00 PM', 12)
ON CONFLICT (slot_label) DO UPDATE SET
  period = EXCLUDED.period,
  sort_order = EXCLUDED.sort_order;
