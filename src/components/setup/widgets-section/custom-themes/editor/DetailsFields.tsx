import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';

import { useDraftEdits } from './useDraftEdits';

import { useThemeGroupsQuery } from '@/api/themes';
import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { InputField } from '@/components/common/InputField';
import { TextareaField } from '@/components/common/TextareaField';
import { useAuthStore } from '@/state/useAuthStore';

/** The theme's name and details, until saving asks for them. */
const DetailsFields: React.FC<{ nameError: string | null }> = ({
  nameError,
}) => {
  const t = useTranslations();
  const { set } = useDraftEdits();
  const name = useThemeDraft((d) => d.name);
  const description = useThemeDraft((d) => d.description);
  const themeGroupId = useThemeDraft((d) => d.groupId);
  const isPublic = useThemeDraft((d) => d.isPublic);
  const user = useAuthStore((s) => s.user);
  const { data: themeGroups = [] } = useThemeGroupsQuery(!!user);
  const themeGroupOptions = useMemo(
    () => [
      { value: '', label: t('widgets.themes.groups.noGroup') },
      ...themeGroups.map((g) => ({ value: g._id, label: g.name })),
    ],
    [themeGroups, t],
  );

  return (
    <div className="space-y-3">
      <InputField
        label={t('common.name')}
        id="themeName"
        errors={
          nameError
            ? { themeName: { type: 'required', message: nameError } }
            : undefined
        }
        inputProps={{
          value: name,
          onChange: (e) => {
            set('name', e.target.value, { gesture: 'name' });
          },
        }}
        placeholder="Eurovision 2026"
      />

      {!!user && (
        <div className="flex flex-col gap-1">
          <CustomSelect
            options={themeGroupOptions}
            value={themeGroupId}
            onChange={(value) => set('groupId', value)}
            label={t('widgets.themes.groups.groupLabel')}
            id="theme-group-select"
            withIndicator={false}
            selectClassName="!shadow-none"
            labelClassName="!text-base mb-1"
          />
        </div>
      )}

      <TextareaField
        id="themeDesc"
        label={t('common.description')}
        placeholder={t('common.optionalDescription')}
        textareaProps={{
          value: description,
          onChange: (e) =>
            set('description', e.target.value, {
              gesture: 'description',
            }),
        }}
      />

      <Checkbox
        id="isPublic"
        label={t('widgets.themes.makeThemePublic')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={isPublic}
        onChange={(e) => set('isPublic', e.target.checked)}
      />
    </div>
  );
};

export default DetailsFields;
