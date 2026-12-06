/**
 * Programme actions as writes to the programme pointers, so the confirmation step and the toasts
 * describe exactly what changes:
 *
 * - `SelectedProgram = <key>` selects a programme (on a cooktop or an oven that is also the start);
 * - `ActiveProgram = <key>` starts that programme;
 * - `ActiveProgram = 0` stops whatever runs, a delayed start included.
 *
 * {@link programmeWriter} routes each to the daemon route that carries it. The daemon sends what the
 * appliance's own description calls for, and the appliance's answer is the outcome.
 */
import type { StartProgramRequest, WriteOutcome, WriteRequest } from '$lib/api-types';
import type { Writer } from '$lib/write.svelte';

export const SELECTED_PROGRAM = 'BSH.Common.Root.SelectedProgram';
export const ACTIVE_PROGRAM = 'BSH.Common.Root.ActiveProgram';
/** The active-programme value that means "nothing runs". */
export const NO_PROGRAMME = '0';

/** The operation states in which a programme runs or waits to, so Stop has something to stop. */
const RUNNING_STATES = new Set(['Run', 'DelayedStart', 'Pause', 'ActionRequired']);

/**
 * Whether a programme runs, by the appliance's operation state where it reports one.
 *
 * The active programme alone is not enough: a dishwasher keeps reporting its last programme as
 * active after an abort while it is `Ready`. Without an operation state, a non-zero active programme
 * is all there is to go on. The state may arrive as its short name or as its full enum key.
 */
export function programmeRuns(
  operation: string | null | undefined,
  active: string | null | undefined,
): boolean {
  if (operation !== null && operation !== undefined && operation !== '') {
    return RUNNING_STATES.has(operation.slice(operation.lastIndexOf('.') + 1));
  }
  return active !== null && active !== undefined && active !== '' && active !== NO_PROGRAMME;
}

/** The routes {@link programmeWriter} needs. */
export interface ProgrammeRoutes {
  write(slug: string, request: WriteRequest): Promise<WriteOutcome>;
  startProgram(slug: string, request: StartProgramRequest): Promise<WriteOutcome>;
  stopProgram(slug: string): Promise<WriteOutcome>;
}

/** A {@link Writer} that sends a start or a stop to its own route and everything else as a write. */
export function programmeWriter(api: ProgrammeRoutes): Writer {
  return (slug, request) => {
    if (request.feature_key !== ACTIVE_PROGRAM) {
      return api.write(slug, request);
    }
    return request.value === NO_PROGRAMME
      ? api.stopProgram(slug)
      : api.startProgram(slug, { program: request.value });
  };
}

/**
 * The programmes worth offering: every named one, except a favourite slot the appliance reports
 * as unused (`BSH.Common.Setting.Favorite.NNN.Functionality` other than `Program`). Selecting an
 * empty favourite is refused by the appliance.
 */
export function offeredProgrammes<P extends { feature_key: string | null }>(
  programs: readonly P[],
  entities: readonly { feature_key: string | null; value: string | null }[],
): P[] {
  return programs.filter((program) => {
    const slot = /\.Favorite\.(\d+)$/u.exec(program.feature_key ?? '')?.[1];
    if (slot === undefined) return true;
    const functionality = entities.find((entity) =>
      entity.feature_key?.endsWith(`.Setting.Favorite.${slot}.Functionality`),
    );
    return functionality?.value === undefined || functionality.value === null
      ? true
      : functionality.value === 'Program';
  });
}

export interface ProgrammeSection<P> {
  /** The group's name, or `null` for programmes directly under the appliance. */
  readonly group: string | null;
  readonly programmes: P[];
}

/**
 * Programmes in the appliance's order, cut into runs of the same group: `Favourites`, then the
 * regular ones, then those offered only from the app. The order is kept as it arrives; consecutive
 * programmes of one group share a section.
 */
export function programmeSections<P extends { group: string | null }>(
  programs: readonly P[],
): ProgrammeSection<P>[] {
  const sections: { group: string | null; programmes: P[] }[] = [];
  for (const program of programs) {
    const last = sections.at(-1);
    if (last !== undefined && last.group === program.group) {
      last.programmes.push(program);
    } else {
      sections.push({ group: program.group, programmes: [program] });
    }
  }
  return sections;
}

/** Why a start from here would be refused now; `null` when nothing stands in its way. */
export type StartBlock = 'running' | 'remoteStart' | 'doorOpen' | null;

/** An enum member as its short name: `BSH.Common.EnumType.OperationState.Run` → `Run`. */
export function memberWord(value: string | null): string | null {
  return value === null ? null : value.slice(value.lastIndexOf('.') + 1);
}

function valueOf(
  entities: readonly { feature_key: string | null; value: string | null }[],
  suffix: string,
): string | null {
  return entities.find((entity) => entity.feature_key?.endsWith(suffix) === true)?.value ?? null;
}

/**
 * What keeps the appliance from starting a programme now: one already runs, remote start is off
 * at the appliance, or its door is open. The appliance would refuse each with a bare error.
 */
export function startBlock(
  entities: readonly { feature_key: string | null; value: string | null }[],
): StartBlock {
  if (
    programmeRuns(
      valueOf(entities, 'Status.OperationState'),
      valueOf(entities, 'Root.ActiveProgram'),
    )
  ) {
    return 'running';
  }
  if (valueOf(entities, 'Status.RemoteControlStartAllowed') === 'false') return 'remoteStart';
  const door = memberWord(valueOf(entities, 'Status.DoorState'));
  return door === 'Open' || door === 'Ajar' ? 'doorOpen' : null;
}

/** The command that pauses or resumes the running programme, when the appliance takes one now. */
export function pauseCommand(
  entities: readonly {
    feature_key: string | null;
    value: string | null;
    writable: boolean;
    available: boolean;
  }[],
): { featureKey: string; resume: boolean } | null {
  const operation = memberWord(valueOf(entities, 'Status.OperationState'));
  const command = (suffix: string) =>
    entities.find(
      (entity) =>
        entity.feature_key?.endsWith(suffix) === true && entity.writable && entity.available,
    )?.feature_key ?? null;
  if (operation === 'Pause') {
    const resume = command('Command.ResumeProgram');
    return resume === null ? null : { featureKey: resume, resume: true };
  }
  if (operation === 'Run') {
    const pause = command('Command.PauseProgram');
    return pause === null ? null : { featureKey: pause, resume: false };
  }
  return null;
}
