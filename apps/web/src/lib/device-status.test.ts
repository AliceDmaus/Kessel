import { describe, expect, it } from 'vitest';
import type { EntityDescriptor } from './api-types';
import { applianceStatus } from './device-status';

function entity(feature_key: string, value: string | null): EntityDescriptor {
  return {
    uid: feature_key.length,
    feature_key,
    feature_path: null,
    access: 'read',
    writable: false,
    options: [],
    label: feature_key,
    label_source: 'prefix',
    prominent: true,
    available: true,
    min: null,
    max: null,
    step: null,
    unit: null,
    description: null,
    option_labels: {},
    value,
  };
}

const power = (value: string) => entity('BSH.Common.Setting.PowerState', value);
const operation = (value: string) => entity('BSH.Common.Status.OperationState', value);

describe('applianceStatus', () => {
  it('says off and on from the power switch while nothing runs', () => {
    expect(applianceStatus([power('Off'), operation('Inactive')])).toEqual({
      text: 'Off',
      tone: 'off',
    });
    expect(applianceStatus([power('On'), operation('Ready')])).toEqual({ text: 'On', tone: 'on' });
  });

  it('shows a running programme with the time left', () => {
    const status = applianceStatus([
      power('On'),
      operation('Run'),
      entity('BSH.Common.Option.RemainingProgramTime', '4800'),
    ]);
    expect(status).toEqual({ text: 'Running · 1 h 20 min left', tone: 'running' });
  });

  it('flags a finished programme and knows nothing without power or state', () => {
    expect(applianceStatus([power('On'), operation('Finished')])?.tone).toBe('attention');
    expect(applianceStatus([])).toBeNull();
  });
});

describe('applianceStatus with full enum keys', () => {
  it('reads a state given as its full enum key', () => {
    expect(
      applianceStatus([
        entity('BSH.Common.Setting.PowerState', 'BSH.Common.EnumType.PowerState.On'),
        entity('BSH.Common.Status.OperationState', 'BSH.Common.EnumType.OperationState.Run'),
      ])?.tone,
    ).toBe('running');
  });
});

describe('applianceStatus in standby', () => {
  it('names standby apart from off', () => {
    expect(applianceStatus([entity('BSH.Common.Setting.PowerState', 'Standby')])).toEqual({
      text: 'Standby',
      tone: 'off',
    });
  });
});
