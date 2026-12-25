import { useCountriesStore } from './countriesStore';
import { jurorAsVoter, makeJuror, MAX_JURORS, normalizeJuror } from './jurors';
import { redrawShowCopies, type ShowCopies } from './redrawShowCopies';
import type { StageVotes } from './scoreboard/types';
import { useScoreboardStore } from './scoreboardStore';

import type { EventStage, Juror } from '@/models';

/*
 * The open contest's jurors (docs/jurors.md): add, edit, remove. A juror's
 * name and picture are copied into every voter list it's in, like a
 * country's, so an edit redraws those copies (setup stages, the running
 * show and its undo history).
 */

const dressStages = <S extends EventStage>(
  stages: S[],
  juror: Juror,
): { stages: S[]; touched: boolean } => {
  const look = jurorAsVoter(juror);
  let touched = false;
  const out = stages.map((stage) => {
    if (!stage.votingCountries?.some((v) => v.code === juror.code)) {
      return stage;
    }
    touched = true;

    return {
      ...stage,
      votingCountries: stage.votingCountries.map((v) =>
        v.code === juror.code ? look : v,
      ),
    };
  });

  return { stages: touched ? out : stages, touched };
};

/**
 * A new juror in the contest ("Juror n", `defaultName` in the fan's
 * language), not yet in any stage. Null at the limit (30).
 */
export const addJuror = (defaultName: (n: number) => string): Juror | null => {
  const { jurors, setJurors } = useCountriesStore.getState();

  if (jurors.length >= MAX_JURORS) return null;
  const juror = normalizeJuror(makeJuror(jurors, defaultName));

  setJurors([...jurors, juror]);

  return juror;
};

/** A juror's new name and picture, wherever it shows. */
export const updateJuror = (
  code: Juror['code'],
  fields: Pick<Juror, 'name' | 'picture'>,
): void => {
  const { jurors, setJurors, configuredEventStages } =
    useCountriesStore.getState();

  if (!jurors.some((j) => j.code === code)) return;
  const juror = normalizeJuror({ code, ...fields });

  setJurors(jurors.map((j) => (j.code === code ? juror : j)));

  const setup = dressStages(configuredEventStages, juror);

  if (setup.touched) {
    useCountriesStore.setState({ configuredEventStages: setup.stages });
  }

  redrawShowCopies(<S extends ShowCopies>(state: S): S => {
    const show = dressStages(state.eventStages ?? [], juror);

    return show.touched ? { ...state, eventStages: show.stages } : state;
  });
};

const omit = <T>(byKey: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(byKey).filter(([k]) => k !== key));

const withoutVoter = (
  votes: Partial<StageVotes>,
  code: string,
): Partial<StageVotes> => {
  const drop = <T>(byVoter: Record<string, T> | undefined) => {
    if (!byVoter || !(code in byVoter)) return byVoter;

    return omit(byVoter, code);
  };

  return {
    ...votes,
    ...(votes.jury ? { jury: drop(votes.jury) } : {}),
    ...(votes.televote ? { televote: drop(votes.televote) } : {}),
    ...(votes.combined ? { combined: drop(votes.combined) } : {}),
    ...(votes.rankingRest
      ? {
          rankingRest: {
            ...(votes.rankingRest.jury
              ? { jury: drop(votes.rankingRest.jury) }
              : {}),
            ...(votes.rankingRest.televote
              ? { televote: drop(votes.rankingRest.televote) }
              : {}),
          },
        }
      : {}),
  };
};

/**
 * Takes a juror out of the contest: its list and every setup stage's voters,
 * channel overrides and predefined ballots. A stage already in the running
 * show keeps its copy and its ballots (the save keeps that juror for it).
 * Returns an undo.
 */
export const removeJuror = (code: Juror['code']): (() => void) => {
  const countries = useCountriesStore.getState();
  const { predefinedVotes, eventStages } = useScoreboardStore.getState();
  const running = new Set(eventStages.map((stage) => stage.id));
  const before = {
    jurors: countries.jurors,
    configuredEventStages: countries.configuredEventStages,
    predefinedVotes,
  };

  const stageIds = new Set<string>();
  const configuredEventStages = countries.configuredEventStages.map((stage) => {
    if (!stage.votingCountries?.some((v) => v.code === code)) return stage;
    stageIds.add(stage.id);
    const voterChannels = omit(stage.voterChannels ?? {}, code);

    return {
      ...stage,
      votingCountries: stage.votingCountries.filter((v) => v.code !== code),
      voterChannels:
        Object.keys(voterChannels).length > 0 ? voterChannels : undefined,
    };
  });

  useCountriesStore.setState({
    jurors: countries.jurors.filter((j) => j.code !== code),
    configuredEventStages,
  });

  if (stageIds.size > 0) {
    useScoreboardStore.setState({
      predefinedVotes: Object.fromEntries(
        Object.entries(predefinedVotes).map(([stageId, votes]) => [
          stageId,
          stageIds.has(stageId) && !running.has(stageId)
            ? withoutVoter(votes, code)
            : votes,
        ]),
      ),
    });
  }

  return () => {
    useCountriesStore.setState({
      jurors: before.jurors,
      configuredEventStages: before.configuredEventStages,
    });
    useScoreboardStore.setState({ predefinedVotes: before.predefinedVotes });
  };
};
