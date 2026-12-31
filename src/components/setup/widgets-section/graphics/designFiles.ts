import { parseDesign } from '@/graphics/model/design';
import { newElementId } from '@/graphics/model/serialize';
import {
  DesignRecord,
  newRecordId,
  putDesignRecord,
} from '@/graphics/storage/designsDb';
import { saveFile } from '@/helpers/fileActions';

const FORMAT = 'douzepoints-design';

/** A copy of a draft as a file: drafts live on one device only. */
export const exportDesignFile = (name: string, design: unknown) =>
  saveFile(
    new Blob(
      [JSON.stringify({ format: FORMAT, version: 1, name, design }, null, 2)],
      { type: 'application/json' },
    ),
    `${name.replace(/[^\w-]+/g, '-').toLowerCase()}.douze-design.json`,
  );

/** Adds a draft from a `.douze-design.json` (or a bare design document). */
export const importDesignFile = async (file: File): Promise<DesignRecord> => {
  const json = JSON.parse(await file.text());
  const raw = json?.format === FORMAT ? json.design : json;
  const design = parseDesign({
    ...raw,
    id: newElementId('design'),
    name: raw?.name || json?.name || file.name.replace(/\.[^.]+$/, ''),
  });
  const now = Date.now();
  const record: DesignRecord = {
    id: newRecordId('d'),
    name: design.name,
    createdAt: now,
    updatedAt: now,
    design,
  };

  await putDesignRecord(record);

  return record;
};
