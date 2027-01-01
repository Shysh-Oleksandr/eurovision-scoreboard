'use client';
import {
  Flag,
  List,
  MoreHorizontal,
  Pencil,
  Settings,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import AnchoredMenu from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import CaptionSelect from '@/components/common/CaptionSelect';
import { Checkbox } from '@/components/common/Checkbox';
import ChoiceRow from '@/components/common/ChoiceRow';
import { CollapsibleSection } from '@/components/common/CollapsibleSection';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { TextAreaField, TextField } from '@/components/common/Field';
import Dialog, { type DialogProps } from '@/components/common/Modal/Dialog';
import FramedModal from '@/components/common/Modal/FramedModal';
import { RangeSlider } from '@/components/common/RangeSlider';
import Segmented from '@/components/common/Segmented';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { SwitchRow } from '@/components/common/Switch';
import { toastWithAction } from '@/components/common/ToastBody';
import { Tooltip } from '@/components/common/Tooltip';
import UserAvatar from '@/components/common/UserAvatar';
import { Input } from '@/components/Input';
import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { getFlagPath } from '@/helpers/getFlagPath';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useGeneralStore } from '@/state/generalStore';
import { openSignIn } from '@/state/signInStore';
import { YEARS_WITH_THEME } from '@/theme/themes';
import { applyCustomTheme } from '@/theme/themeUtils';
import type { CustomTheme } from '@/types/customTheme';

/** Custom themes at the ends of the range: a pale, light one and a dark one. */
const CUSTOM = {
  'Light custom': { hue: 55, shadeValue: 95 },
  'Dark custom': { hue: 230, shadeValue: 15 },
};

const COUNTRIES = ALL_COUNTRIES.map((country) => ({
  value: country.code,
  label: country.name,
  imageUrl: getFlagPath(country),
}));

const TABS = [
  { value: 'yours', label: 'Yours' },
  { value: 'saved', label: 'Saved' },
  { value: 'community', label: 'Community' },
] as const;

const Part: React.FC<{
  name: string;
  from: string;
  children: React.ReactNode;
}> = ({ name, from, children }) => (
  <section className="rounded-2xl border border-hair-2 bg-p-950 p-5">
    <h2 className="text-[17px] font-extrabold tracking-[-.02em]">{name}</h2>
    <p className="mb-4 text-[12.5px] font-semibold text-white/70">{from}</p>
    {children}
  </section>
);

type Demo = Omit<DialogProps, 'isOpen' | 'onClose'>;

const UiParts: React.FC = () => {
  const { confirm } = useConfirmation();
  const setTheme = useGeneralStore((s) => s.setTheme);
  const [theme, setThemeName] = useState('2026');
  const [text, setText] = useState('Eurovision Reimagined');
  const [notes, setNotes] = useState('');
  const [country, setCountry] = useState('RS');
  const [sort, setSort] = useState<'latest' | 'likes'>('latest');
  const [on, setOn] = useState(true);
  const [choice, setChoice] = useState('both');
  const [seconds, setSeconds] = useState(10);
  const [view, setView] = useState<'a' | 'b' | 'c'>('a');
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('yours');
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<Demo | null>(null);
  const [frame, setFrame] = useState(false);

  // The dialogs are on the page's root: the whole page wears the theme.
  useEffect(() => {
    if (theme in CUSTOM) {
      const { hue, shadeValue } = CUSTOM[theme as keyof typeof CUSTOM];

      applyCustomTheme({
        _id: 'dev-ui',
        name: theme,
        baseThemeYear: '2025',
        hue,
        shadeValue,
        overrides: {},
      } as unknown as CustomTheme);
    } else {
      setTheme(theme);
    }
  }, [setTheme, theme]);

  const close = () => setDialog(null);
  const DIALOGS: Record<string, Demo> = {
    'Short form': {
      title: 'New theme group',
      action: { label: 'Create', onClick: close },
      children: (
        <TextField
          data-autofocus=""
          label="Name"
          value={text}
          onValue={setText}
        />
      ),
    },
    'Edit, with Delete': {
      title: 'Edit theme group',
      action: { label: 'Save', onClick: close },
      lead: { label: 'Delete', onClick: close, tone: 'danger' },
      children: <TextField label="Name" value={text} onValue={setText} />,
    },
    'Three ways': {
      title: 'Save 2027 as a new contest?',
      text: '“Eurovision 2026” already has a result. If you replace it, you can’t get it back.',
      action: { label: 'Save as new', onClick: close },
      secondary: { label: 'Replace 2026', onClick: close },
    },
    'Long labels': {
      title: 'Teilnehmer zurückziehen oder disqualifizieren',
      text: 'Nur für Runden, die noch nicht begonnen haben.',
      action: { label: 'Disqualifizieren', onClick: close },
      cancel: { label: 'Weiter bearbeiten' },
      secondary: { label: 'Ohne Speichern schließen', onClick: close },
    },
    'Longer than the screen': {
      title: 'Choices',
      action: { label: 'Done', onClick: close },
      children: (
        <div className="flex flex-col gap-2">
          {COUNTRIES.slice(0, 24).map((c) => (
            <ChoiceRow
              key={c.value}
              type="radio"
              name="long"
              checked={country === c.value}
              onChange={() => setCountry(c.value)}
              title={c.label}
            />
          ))}
        </div>
      ),
    },
    'Only ×': {
      title: 'Load a preset',
      children: <p className="py-8 text-center">No presets saved yet.</p>,
    },
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-black text-white">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-hair bg-black px-5 py-3">
        <h1 className="mr-auto text-[20px] font-extrabold">Shared parts</h1>
        <select
          aria-label="Theme"
          value={theme}
          onChange={(e) => setThemeName(e.target.value)}
          className="dp-field h-[40px] rounded-xl px-3 font-bold"
        >
          {[...Object.keys(CUSTOM), ...YEARS_WITH_THEME.slice().reverse()].map(
            (name) => (
              <option key={name}>{name}</option>
            ),
          )}
        </select>
      </header>

      <main className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <Part name="Button" from="common/Button">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="cta">cta</Button>
            <Button Icon={<Settings className="size-[18px]" />}>surface</Button>
            <Button variant="quiet">quiet</Button>
            <Button variant="quiet" className="dp-act--danger">
              quiet, red
            </Button>
            <Button variant="danger">danger</Button>
            <Button className="is-on">is-on</Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
              <Button key={size} size={size}>
                {size}
              </Button>
            ))}
            <Button title="More" Icon={<MoreHorizontal className="size-5" />} />
            <Button variant="cta" disabled>
              disabled
            </Button>
            <Button variant="cta" isLoading>
              loading
            </Button>
          </div>
        </Part>

        <Part
          name="Dialog, confirmation"
          from="common/Modal/Dialog, useConfirmation"
        >
          <div className="flex flex-wrap gap-2">
            {Object.entries(DIALOGS).map(([name, props]) => (
              <Button key={name} onClick={() => setDialog(props)}>
                {name}
              </Button>
            ))}
            <Button
              onClick={() =>
                confirm({
                  key: 'dev-ui',
                  title: 'End this show?',
                  description:
                    'The votes given so far will be gone. Your setup stays as it is.',
                  confirmText: 'End the show',
                  cancelText: 'Keep going',
                  onConfirm: () => {},
                })
              }
            >
              Confirmation
            </Button>
            <Button
              onClick={() =>
                confirm({
                  key: 'dev-ui-danger',
                  type: 'danger',
                  title: 'Delete “Eurovision 2026”?',
                  description: 'You can’t get it back.',
                  confirmText: 'Delete contest',
                  cancelText: 'Keep it',
                  onConfirm: () => {},
                })
              }
            >
              Danger
            </Button>
            <Button onClick={() => setFrame(true)}>FramedModal</Button>
          </div>
        </Part>

        <Part name="Field" from="common/Field: TextField, TextAreaField">
          <div className="flex flex-col gap-3">
            <TextField
              label="Name"
              value={text}
              onValue={setText}
              hint="Shown on your contest card."
            />
            <TextField
              label="Username"
              prefix="@"
              value="sa sha"
              onValue={() => {}}
              error="No spaces. Try sa-sha."
            />
            <TextAreaField
              label="Details (optional)"
              placeholder="Anything that helps"
              value={notes}
              onValue={setNotes}
            />
            <Input placeholder="Input: no name inside" aria-label="Input" />
          </div>
        </Part>

        <Part name="CustomSelect" from="common/customSelect, in a form">
          <div className="flex flex-col gap-3">
            <CustomSelect
              label="Leave out the votes of"
              options={COUNTRIES}
              groups={[
                { label: 'In this final', options: COUNTRIES.slice(0, 4) },
                { label: 'Everyone else', options: COUNTRIES.slice(4) },
              ]}
              value={country}
              onChange={setCountry}
              getImageClassName={() => '!h-[18px] !w-[27px] rounded-[3px]'}
            />
            <CustomSelect
              label="Results so far"
              withIndicator={false}
              options={[
                { value: 'a', label: 'Top 5' },
                { value: 'b', label: 'Top 10' },
                { value: 'c', label: 'Everyone' },
              ]}
              value={view}
              onChange={(next) => setView(next as typeof view)}
            />
          </div>
        </Part>

        <Part name="CaptionSelect" from="common/CaptionSelect, in a toolbar">
          <CaptionSelect
            caption="Sort by"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'latest', label: 'Latest' },
              { value: 'likes', label: 'Most liked' },
            ]}
          />
        </Part>

        <Part
          name="Switch, checkbox, choice"
          from="common/Switch, Checkbox, ChoiceRow"
        >
          <SwitchRow
            label="Limit manual televote points"
            hint="A voter can’t give more than there are"
            isOn={on}
            onChange={setOn}
          />
          <SwitchRow
            label="The other way round"
            isOn={!on}
            onChange={(v) => setOn(!v)}
          />
          <SwitchRow label="Disabled" isOn disabled onChange={() => {}} />
          <Checkbox
            id="dev-ui-check"
            label="Allow points several times"
            checked={on}
            onChange={(e) => setOn(e.target.checked)}
          />
          <div className="mt-2 flex flex-col gap-2">
            {['both', 'juries'].map((value) => (
              <ChoiceRow
                key={value}
                type="radio"
                name="dev-ui-choice"
                checked={choice === value}
                onChange={() => setChoice(value)}
                title={value === 'both' ? 'Juries and televote' : 'Juries only'}
                hint="What it means"
              />
            ))}
          </div>
        </Part>

        <Part name="RangeSlider" from="common/RangeSlider">
          <RangeSlider
            id="dev-ui-range"
            label="Time between votes"
            min={1}
            max={30}
            value={seconds}
            onChange={setSeconds}
            formatValue={(v) => `${v} s`}
            minLabel="1 s"
            maxLabel="30 s"
          />
        </Part>

        <Part
          name="Segmented, tabs"
          from="common/Segmented (choices), SegmentedTabs (places)"
        >
          <div className="flex flex-col items-start gap-3">
            {(['sm', 'md', 'lg'] as const).map((size) => (
              <Segmented
                key={size}
                size={size}
                ariaLabel={size}
                value={view}
                onChange={setView}
                options={[
                  { value: 'a', label: 'Total', icon: <List size={15} /> },
                  { value: 'b', label: 'Jury' },
                  { value: 'c', label: 'Televote' },
                ]}
              />
            ))}
            <span id="dev-ui-tabs" className="sr-only">
              Places
            </span>
            <SegmentedTabs
              className="flex"
              tabs={TABS}
              value={tab}
              onChange={setTab}
              ariaLabelledBy="dev-ui-tabs"
            />
          </div>
        </Part>

        <Part
          name="Menu, tooltip, toast"
          from="common/AnchoredMenu, Tooltip, helpers/toast"
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              ref={setAnchor}
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="dp-act h-[40px] rounded-xl px-3 text-[13px] font-extrabold"
            >
              Menu
            </button>
            <AnchoredMenu
              open={menuOpen}
              anchor={anchor}
              onClose={() => setMenuOpen(false)}
              items={[
                { variant: 'header', label: 'This contest' },
                {
                  label: 'Edit details',
                  icon: <Pencil className="size-4" />,
                },
                {
                  label: 'Report',
                  description: 'Sign in first',
                  disabled: true,
                  icon: <Flag className="size-4" />,
                },
                'hr',
                {
                  label: 'Delete',
                  variant: 'danger',
                  icon: <Trash2 className="size-4" />,
                },
              ]}
            />
            <Tooltip content="Why this is here, in a sentence or two.">
              <span className="text-[14px] font-bold">Tooltip</span>
            </Tooltip>
            <Button onClick={() => toast.success('Contest saved')}>
              Toast
            </Button>
            <Button
              onClick={() =>
                toastWithAction({
                  message: 'Removed from your saved themes',
                  action: 'Undo',
                  doneLabel: 'Undone',
                  onAction: () => {},
                })
              }
            >
              Toast with Undo
            </Button>
          </div>
        </Part>

        <Part
          name="People"
          from="common/UserAvatar, UserInfo, PeopleDialog, FollowButton"
        >
          <div className="flex gap-3">
            <UserAvatar user={{ name: 'Jose Luis Silva' }} />
            <UserAvatar user={{ username: 'krystian-z' }} />
            <UserAvatar user={null} />
          </div>
        </Part>

        <Part name="Signing in" from="auth/SignInDialog (openSignIn)">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => openSignIn()}>Sign in</Button>
            <Button onClick={() => openSignIn('contest')}>With a reason</Button>
          </div>
        </Part>

        <Part name="CollapsibleSection" from="common/CollapsibleSection">
          <CollapsibleSection title="What the juries decide" defaultExpanded>
            <p>Half of the points.</p>
          </CollapsibleSection>
          <CollapsibleSection title="How the televote is counted">
            <p>By country.</p>
          </CollapsibleSection>
        </Part>
      </main>

      {dialog && <Dialog {...dialog} isOpen onClose={close} />}
      <FramedModal
        isOpen={frame}
        onClose={() => setFrame(false)}
        title="A screen"
        tabs={{ items: TABS, value: tab, onChange: setTab, placement: 'bar' }}
        renderPanel={(value) => <p>{value}</p>}
        widthClassName="2cols:!w-[min(100%,820px)]"
        heightClassName="2cols:!h-[480px]"
      />
    </div>
  );
};

export default UiParts;
