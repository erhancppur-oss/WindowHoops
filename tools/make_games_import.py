"""Packs the achievements for Play Console > Achievements > Import (zip with CSV files and icons)."""
import os, zipfile
G = os.path.join(os.path.dirname(__file__), '..', 'store', 'games')
# key, name, description, steps (0 = one-off), points
A = [('first_basket', 'First Basket', 'Throw a ball through an open window.', 0, 5),
     ('bank_shot', 'Off the Frame', 'Score a bank shot.', 0, 10),
     ('curveball', 'Bend It', 'Score with a curveball.', 0, 10),
     ('on_fire', 'On Fire', 'Score 3 baskets in a row.', 0, 15),
     ('unstoppable', 'Unstoppable', 'Score 8 baskets in a row.', 0, 40),
     ('no_misses', 'Three-Star Shooter', 'Clear a level with 3 stars.', 0, 20),
     ('act_one', 'Ground Floor Cleared', 'Clear the first 4 levels.', 0, 30),
     ('night_owl', 'Night Owl', 'Score 3000 points in one Night Shift.', 0, 70),
     ('vault', 'Hoops Are Back', "Beat Mr. Vance and win back the city's hoops.", 0, 100),
     ('legend', 'Street Legend', 'Score 200 baskets in total.', 200, 100)]
assert not any(',' in a[1] + a[2] for a in A)
with zipfile.ZipFile(os.path.join(G, 'achievements.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('AchievementsMetadata.csv', ''.join(f'{n},{d},{bool(s)},{s or ""},Revealed,{p},{i}\n' for i, (k, n, d, s, p) in enumerate(A, 1)))
    z.writestr('AchievementsIconsMappings.csv', ''.join(f'{n},{k}.png\n' for k, n, d, s, p in A))
    for a in A: z.write(os.path.join(G, a[0] + '.png'), a[0] + '.png')
