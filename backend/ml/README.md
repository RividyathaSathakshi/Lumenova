# Lumenova model improvement workflow

The live model is `sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1` (YOLO26s, Roboflow project
`lumenova-strips` version 1, classes `strip`, `glucose`, `ketone`). Roboflow's evaluation on the 53 test
images: mAP50 98.1%, mAP50-95 75.8%. Backup if it fails: `urine-test-strips-main/24` (public, not ours).
The camera reads **only** the glucose and ketone pads. Other pads stay manual until a model is
trained, evaluated and approved for them.

Nothing in this folder deploys a model on its own. A new model goes live only after it is
evaluated on the same held out test split as the current model, passes the comparison gate,
is approved by a named person, and someone changes `ROBOFLOW_MODEL` and restarts the backend.

## Consent and data rules

- Only use images collected for training with explicit, recorded consent and reviewed by a person.
- **Never** upload users' personal scan images to Roboflow or a training set. The app has no
  code path that does this, and none should be added without a consent flow and review.
- Remove faces, names and anything identifying from photos before annotation.

## Steps

| Step | Where | Command or action |
| --- | --- | --- |
| 1. Collect | Outside the app | Authorised photos only, many phones, lights and backgrounds |
| 2. Annotate | Roboflow | Label `glucose`, `ketone` and `strip` boxes; a second person reviews |
| 3. Version | Roboflow | Generate a dataset version with fixed train / valid / test splits and augmentation (train split only) |
| 4. Export | Roboflow | Export the version in **COCO** format and unzip it into `ml-data/<version>/` |
| 5. Quality check | here | `python -m ml.qc ml-data/<version>` fails on unreadable images, bad boxes or train/test leakage |
| 6. Train | Roboflow | Train the new version; record the model id, e.g. `lumenova-strips/2` |
| 7. Evaluate | here | `python -m ml.evaluate ml-data/<version> --model lumenova-strips/2 --out ml/reports/strips-2.json` (needs `ROBOFLOW_API_KEY`) |
| 8. Evaluate the current model on the **same** test split | here | `python -m ml.evaluate ml-data/<version> --model lumenova-strips/1 --out ml/reports/strips-1.json` |
| 9. Register and compare | here | `python -m ml.registry register ...` then `python -m ml.registry compare lumenova-strips/2` |
| 10. Approve | here | `python -m ml.registry approve lumenova-strips/2 --by "Name"` (refused if any metric drops more than 1 point or the test sets differ) |
| 11. Activate | here | `python -m ml.registry activate lumenova-strips/2`, then set `ROBOFLOW_MODEL` and restart the backend |
| 12. Roll back | here | `python -m ml.registry rollback`, then set `ROBOFLOW_MODEL` as printed and restart |

Metrics (from `app/services/metrics.py`, also used by the in app comparison): precision, recall and
F1 at IoU 0.5, mAP50, and mAP50-95 averaged over IoU 0.50 to 0.95. They describe how well pads are
**located**, not how accurate a health reading is.

Run the commands inside the backend container on Windows PowerShell with:

```powershell
docker compose run --rm -v ${PWD}/ml-data:/app/ml-data backend python -m ml.qc ml-data/<version>
```
