'use client';

import { Check, ExternalLink, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  useDecideSuggestionMutation,
  useLineupQueueQuery,
  useOfficialListQuery,
  useRemoveOfficialMutation,
} from '@/api/lineupLibrary';
import Button from '@/components/common/Button';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { getFlagPath } from '@/helpers/getFlagPath';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useAuthStore } from '@/state/useAuthStore';
import { getHostingLogoByCountryCode } from '@/theme/hosting';
import type {
  EntryQueue,
  LineupCredit,
  QueueCheckId,
  QueueGroup,
  QueueSuggestion,
  StageDigest,
} from '@/types/lineupLibrary';

/** Standard countries come back as their code: the queue names them. */
const COUNTRY_NAMES = new Map(ALL_COUNTRIES.map((c) => [c.code, c.name]));

// Newer backends may send checks this page doesn't name yet, so it falls
// back to the id.
const CHECK_LABELS: Record<QueueCheckId, string> = {
  entriesHaveSongs: 'Every entry has an artist and a song',
  stageSizesAddUp: 'Stage sizes add up',
  votersSet: 'Voters set on every stage',
  yearMatches: 'The year matches',
  jurorsNamedByRole: 'Jurors',
};

const checkLabel = (id: string) =>
  CHECK_LABELS[id as keyof typeof CHECK_LABELS] ?? id;

const byLabel = (credit?: LineupCredit) =>
  credit?.userId ? `@${credit.username ?? '?'}` : 'a former fan';

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

/** A stage's entries, ringing the ones that are new or moved. */
const StageColumn = ({
  stages,
  against,
}: {
  stages: StageDigest[];
  against?: StageDigest[];
}) => {
  const before = useMemo(() => {
    const map = new Map<string, string[]>();

    against?.forEach((s) =>
      map.set(
        s.id,
        s.entries.map((e) => e.code),
      ),
    );

    return map;
  }, [against]);

  return (
    <div className="space-y-3">
      {stages.map((stage) => {
        const old = before.get(stage.id);

        return (
          <div key={stage.id}>
            <p className="mb-1.5 text-[12.5px] font-bold text-white/55">
              {stage.name}, {stage.votingMode.toLowerCase().replace(/_/g, ' ')}
            </p>
            {stage.jurors?.length ? (
              <p className="mb-1.5 text-[12.5px] text-white/60">
                Jurors: {stage.jurors.join(', ')}
              </p>
            ) : null}
            {stage.entries.length === 0 ? (
              <p className="text-[13px] text-white/45">Filled by qualifiers</p>
            ) : (
              <ol className="space-y-1">
                {stage.entries.map((entry, index) => {
                  const changed =
                    against && (!old || old[index] !== entry.code);

                  return (
                    <li
                      key={entry.code}
                      className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[13.5px] ${
                        changed
                          ? 'bg-white/[0.06] ring-1 ring-accent'
                          : 'bg-white/[0.03]'
                      }`}
                    >
                      <span className="w-5 text-right text-white/50">
                        {index + 1}
                      </span>
                      <img
                        src={entry.flag || getFlagPath(entry.code)}
                        alt=""
                        className="h-4 w-6 flex-none rounded-sm object-cover"
                      />
                      <span className="min-w-0 truncate font-bold">
                        {entry.artist ??
                          COUNTRY_NAMES.get(entry.name) ??
                          entry.name}
                      </span>
                      {entry.song && (
                        <span className="min-w-0 truncate text-white/60">
                          {entry.song}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        );
      })}
    </div>
  );
};

const countryName = (code: string) => COUNTRY_NAMES.get(code) ?? code;

/**
 * The Official tab: every official lineup and entry, each with Remove
 * official (the copy goes; the suggestions chosen for it become not chosen,
 * the ones it closed go back to the queue).
 */
const OfficialTab = () => {
  const { data, isLoading, error } = useOfficialListQuery();
  const remove = useRemoveOfficialMutation();
  const { confirm } = useConfirmation();

  const onRemove = (kind: 'lineup' | 'entry', id: string, label: string) =>
    confirm({
      key: 'lineup-remove-official',
      type: 'danger',
      title: `Remove “${label}” from the library?`,
      description:
        kind === 'lineup'
          ? 'Deletes the official lineup, every version. The suggestions chosen for it become not chosen; the ones it closed go back to the queue. Contests fans already opened from it keep their copy.'
          : 'Deletes the official entry. Setups of that year show the edition’s song again. The suggestion chosen for it becomes not chosen; the ones it closed go back to the queue.',
      confirmText: 'Remove from library',
      onConfirm: async () => {
        try {
          await remove.mutateAsync({ kind, id });
          toast.success('Removed from the library');
        } catch (err: any) {
          toast.error(err?.response?.data?.message || 'Action failed');
        }
      },
    });

  if (isLoading) return <p className="text-white/60">Loading…</p>;
  if (error || !data) {
    return (
      <p className="text-[var(--badge-red-ink)]">
        Couldn&apos;t load the official lineups.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h2 className="text-[17px] font-bold">
          Official lineups ({data.lineups.length})
        </h2>
        {data.lineups.length === 0 ? (
          <p className="text-white/60">None yet.</p>
        ) : (
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-white/15 text-left text-[12.5px] text-white/55">
                <th className="px-3 py-2">National final</th>
                <th className="px-3 py-2">Size</th>
                <th className="px-3 py-2">By</th>
                <th className="px-3 py-2">Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.lineups.map((lineup) => (
                <tr key={lineup._id} className="border-b border-white/10">
                  <td className="px-3 py-2">
                    <span className="font-bold">{lineup.name}</span>
                    <span className="block text-[12.5px] text-white/55">
                      {countryName(lineup.countryCode)}, {lineup.year}, version{' '}
                      {lineup.version}
                      {lineup.complete ? '' : ', still being announced'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-white/70">
                    {lineup.entriesCount} entries, {lineup.stagesCount}{' '}
                    {lineup.stagesCount === 1 ? 'stage' : 'stages'}
                  </td>
                  <td className="px-3 py-2 text-white/70">
                    {lineup.contributors.map(byLabel).join(', ')}
                  </td>
                  <td className="px-3 py-2 text-white/55">
                    {formatDate(lineup.updatedAt)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      variant="surface"
                      size="sm"
                      className="dp-act--danger"
                      disabled={remove.isPending}
                      onClick={() =>
                        onRemove('lineup', lineup._id, lineup.name)
                      }
                    >
                      Remove official
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-[17px] font-bold">
          Official entries ({data.entries.length})
        </h2>
        {data.entries.length === 0 ? (
          <p className="text-white/60">None yet.</p>
        ) : (
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-white/15 text-left text-[12.5px] text-white/55">
                <th className="px-3 py-2">Country</th>
                <th className="px-3 py-2">Entry</th>
                <th className="px-3 py-2">By</th>
                <th className="px-3 py-2">Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.entries.map((entry) => (
                <tr key={entry._id} className="border-b border-white/10">
                  <td className="px-3 py-2 font-bold">
                    {countryName(entry.countryCode)} {entry.year}
                  </td>
                  <td className="px-3 py-2">
                    {entry.artist}
                    <span className="block text-[12.5px] text-white/55">
                      {entry.song}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-white/70">
                    {entry.contributors.map(byLabel).join(', ')}
                  </td>
                  <td className="px-3 py-2 text-white/55">
                    {formatDate(entry.updatedAt)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      variant="surface"
                      size="sm"
                      className="dp-act--danger"
                      disabled={remove.isPending}
                      onClick={() =>
                        onRemove(
                          'entry',
                          entry._id,
                          `${countryName(entry.countryCode)} ${entry.year}: ${
                            entry.artist
                          }`,
                        )
                      }
                    >
                      Remove official
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};

/**
 * The lineup library's review queue (`.scratch/seasons/spec.md` §6): fans'
 * suggestions of real lineups and entries, grouped by national final, with
 * the checks, what changed against the official version and the versions
 * side by side. Make official stores a copy (ADR 0003); Not chosen needs no
 * reason. Website only, English, admins only.
 */
function AdminLineupsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const titleId = useId();
  const [kind, setKind] = useState<'lineup' | 'entry' | 'official'>('lineup');
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [suggestionId, setSuggestionId] = useState<string | null>(null);

  useEffect(() => {
    if (accessToken !== null && (!user || !user.isAdmin)) router.push('/');
  }, [user, accessToken, router]);

  const { data, isLoading, error } = useLineupQueueQuery(
    kind === 'entry' ? 'entry' : 'lineup',
    kind !== 'official',
  );
  const decide = useDecideSuggestionMutation();

  const groups = kind === 'lineup' ? (data as QueueGroup[]) ?? [] : [];
  const entries = kind === 'entry' ? (data as EntryQueue | undefined) : null;
  const group = groups.find((g) => g.key === groupKey) ?? groups[0];
  const suggestion: QueueSuggestion | undefined =
    group?.suggestions.find((s) => s._id === suggestionId) ??
    group?.suggestions[0];

  const run = async (id: string, decision: 'official' | 'not-chosen') => {
    try {
      await decide.mutateAsync({ id, decision });
      toast.success(decision === 'official' ? 'Made official' : 'Not chosen');
      setSuggestionId(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Action failed');
    }
  };

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen bg-primary-950 p-8 text-white">
        Checking access…
      </div>
    );
  }

  return (
    <div className="safe-area-padding h-full overflow-y-auto bg-primary-950 text-white">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 id={titleId} className="text-3xl font-bold">
              Lineup suggestions
            </h1>
            <p className="mt-1 text-sm text-white/60">
              Only admins see this page.
            </p>
          </div>
          <SegmentedTabs
            tabs={[
              { value: 'lineup', label: 'Lineups' },
              { value: 'entry', label: 'Entries' },
              { value: 'official', label: 'Official' },
            ]}
            value={kind}
            onChange={(value) => {
              setKind(value);
              setGroupKey(null);
              setSuggestionId(null);
            }}
            ariaLabelledBy={titleId}
          />
        </header>

        {kind === 'official' ? (
          <OfficialTab />
        ) : isLoading ? (
          <p className="text-white/60">Loading…</p>
        ) : error ? (
          <p className="text-[var(--badge-red-ink)]">
            Couldn&apos;t load the queue.
          </p>
        ) : kind === 'entry' ? (
          !entries?.suggestions.length ? (
            <p className="text-white/60">Nothing to review.</p>
          ) : (
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="border-b border-white/15 text-left text-[12.5px] text-white/55">
                  <th className="px-3 py-2">Country</th>
                  <th className="px-3 py-2">Suggested entry</th>
                  <th className="px-3 py-2">Now</th>
                  <th className="px-3 py-2">From</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {entries.suggestions.map((s) => (
                  <tr key={s._id} className="border-b border-white/10">
                    <td className="px-3 py-2 font-bold">
                      {s.countryCode} {s.year}
                    </td>
                    <td className="px-3 py-2">
                      {s.artist}
                      <span className="block text-[12.5px] text-white/55">
                        {s.song}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-white/60">
                      {s.current ? (
                        <>
                          {s.current.artist}
                          <span className="block text-[12.5px] text-white/45">
                            {s.current.song}
                          </span>
                        </>
                      ) : (
                        'None yet'
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {byLabel(s.by)}
                      <span className="block text-[12.5px] text-white/55">
                        {formatDate(s.createdAt)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <Button
                        variant="surface"
                        size="sm"
                        className="dp-act--quiet mr-1"
                        disabled={decide.isPending}
                        onClick={() => void run(s._id, 'not-chosen')}
                      >
                        Not chosen
                      </Button>
                      <Button
                        variant="surface"
                        size="sm"
                        disabled={decide.isPending}
                        onClick={() => void run(s._id, 'official')}
                      >
                        Make official
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : groups.length === 0 ? (
          <p className="text-white/60">
            Nothing to review. New suggestions show up here, grouped by national
            final.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-[300px_minmax(0,1fr)]">
            <nav className="space-y-1">
              {groups.map((g) => {
                const failing = g.suggestions.some((s) =>
                  s.checks.some((c) => !c.ok),
                );

                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => {
                      setGroupKey(g.key);
                      setSuggestionId(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                      g.key === group?.key
                        ? 'bg-white/10 ring-1 ring-accent'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <img
                      src={
                        getHostingLogoByCountryCode(g.countryCode) ||
                        getFlagPath(g.countryCode)
                      }
                      alt=""
                      className="size-8 flex-none object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{g.name}</span>
                      <span
                        className={`block text-[12.5px] ${
                          failing
                            ? 'text-[var(--badge-red-ink)]'
                            : 'text-white/55'
                        }`}
                      >
                        {g.official
                          ? `Update to version ${g.official.version + 1}`
                          : 'New'}
                        {failing ? ', checks fail' : ''}
                      </span>
                    </span>
                    <span className="text-[12.5px] font-bold text-white/70">
                      {g.suggestions.length}
                    </span>
                  </button>
                );
              })}
            </nav>

            {group && suggestion && (
              <section className="min-w-0 space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold">{group.name}</h2>
                    <p className="mt-1 text-[13px] text-white/70">
                      From {byLabel(suggestion.by)},{' '}
                      {formatDate(suggestion.createdAt)}.{' '}
                      {suggestion.complete
                        ? 'Complete.'
                        : 'Still being announced.'}
                    </p>
                    {suggestion.source && (
                      <a
                        href={suggestion.source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[13px] text-white/70 underline"
                      >
                        {suggestion.source.title ?? suggestion.source.url}
                        {suggestion.source.license
                          ? ` (${suggestion.source.license})`
                          : ''}
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </div>
                  {group.suggestions.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {group.suggestions.map((s) => (
                        <Button
                          key={s._id}
                          variant="surface"
                          size="sm"
                          className={s._id === suggestion._id ? 'is-on' : ''}
                          onClick={() => setSuggestionId(s._id)}
                        >
                          {byLabel(s.by)}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <h3 className="text-[14px] font-bold">Checks</h3>
                      {suggestion.checks.map((c) => (
                        <p
                          key={c.id}
                          className={`flex items-start gap-2 text-[13px] ${
                            c.ok
                              ? 'text-white/80'
                              : 'text-[var(--badge-red-ink)]'
                          }`}
                        >
                          {c.ok ? (
                            <Check className="mt-0.5 size-4 flex-none text-accent" />
                          ) : (
                            <X className="mt-0.5 size-4 flex-none text-[var(--badge-red-ink)]" />
                          )}
                          <span>
                            {checkLabel(c.id)}
                            {c.detail ? `: ${c.detail}` : ''}
                          </span>
                        </p>
                      ))}
                    </div>
                    {suggestion.diff && group.official && (
                      <div className="space-y-1 text-[13px] text-white/80">
                        <h3 className="text-[14px] font-bold text-white">
                          Against version {group.official.version}
                        </h3>
                        <p>+{suggestion.diff.added} entries</p>
                        <p>−{suggestion.diff.removed} removed</p>
                        <p>
                          {suggestion.diff.changedStages.length
                            ? `Changed: ${suggestion.diff.changedStages.join(
                                ', ',
                              )}`
                            : 'No stage changed'}
                        </p>
                        {suggestion.diff.stagesChanged && (
                          <p>The stages themselves changed</p>
                        )}
                      </div>
                    )}
                  </div>
                  <div
                    className={`grid gap-5 ${
                      group.official ? 'md:grid-cols-2' : ''
                    }`}
                  >
                    {group.official && (
                      <div>
                        <h3 className="mb-2 text-[14px] font-bold">
                          Official, version {group.official.version}
                        </h3>
                        <StageColumn stages={group.official.stages} />
                      </div>
                    )}
                    <div>
                      <h3 className="mb-2 text-[14px] font-bold">
                        This suggestion
                      </h3>
                      <StageColumn
                        stages={suggestion.stages}
                        against={group.official?.stages}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
                  <Button
                    variant="surface"
                    size="lg"
                    className="dp-act--quiet"
                    disabled={decide.isPending}
                    onClick={() => void run(suggestion._id, 'not-chosen')}
                  >
                    Not chosen
                  </Button>
                  <Button
                    variant="cta"
                    size="lg"
                    disabled={decide.isPending}
                    onClick={() => void run(suggestion._id, 'official')}
                  >
                    Make official
                  </Button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminLineupsPage;
