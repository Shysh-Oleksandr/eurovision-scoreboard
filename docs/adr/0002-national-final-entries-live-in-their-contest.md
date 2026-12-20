# National final entries live in their contest

A national final's entries (artist, song, flag) are stored only in that contest's snapshot, not as the account's custom entries; "Save to my entries" copies one into the library when a fan wants it. A season with 15 national finals of ~30 entries would otherwise bury the custom entry library and create hundreds of backend `custom-entries` documents (and uploads) per fan, which the owner pays for in MongoDB and R2 storage.

## Consequences

- The lineup, voters and board must resolve entries carried by the open contest, as they already do for a loaded contest's imported entries.
- National final entries get no uploaded images in v1: the country's flag, a preset or an image link.
