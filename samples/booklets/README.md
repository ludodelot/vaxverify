# Grouped booklet samples

`catalog.json` is the source of truth for booklet-level test inputs. Each item is one document; its ordered `pages` are the photos submitted together to `POST /api/booklet`. A `single` photo is a portrait page, while a `spread` photo contains two facing pages and is split by the reader service. The server accepts at most four photos per booklet.

The images here are fictional training material. Their source filenames and personal labels were removed; use only the `case-NN` identifiers in code and reports. OCR ground truth is not included yet, so these inputs can exercise grouped reading but must not be used for accuracy claims until an expected transcript has been reviewed and added.

Validate catalog paths, ordering, photo decodability, and layout before adding a case:

```sh
python tools/validate_booklet_catalog.py
```

Add new files under a neutral case ID, list them in order, and set the layout for every photo. Keep the number of photos at four or fewer. Do not infer a person's identity or medical facts from filenames.
