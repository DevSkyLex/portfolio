import type { SkillColumn } from '@vfortin/content-web-model';
import { stackLayers } from '@internal/content-web-ui/lib/tech/utils/stack-layers/stack-layers.utils';

/** Builds a row of the skills section that holds these technologies. */
function row(id: string, ...techs: readonly string[]): SkillColumn {
  return {
    id,
    domain: id,
    usage: '',
    techs: techs.map((key: string): { key: string; language: null } => ({ key, language: null })),
  };
}

describe('stackLayers', (): void => {
  it('takes the first technology of each layer, whatever the row that holds it', (): void => {
    expect(
      stackLayers([
        row('web', 'docker', 'angular', 'react'),
        row('api', 'postgresql', 'nestjs', 'php'),
      ]),
    ).toEqual({ face: 'angular', api: 'nestjs', database: 'postgresql' });
  });

  it('lets the mobile application stand for a missing web interface', (): void => {
    expect(stackLayers([row('mobile', 'flutter'), row('api', 'symfony', 'mysql')])).toEqual({
      face: 'flutter',
      api: 'symfony',
      database: 'mysql',
    });
  });

  it('draws nothing when a layer has no technology', (): void => {
    expect(stackLayers([])).toBeNull();
    expect(stackLayers([row('web', 'angular'), row('api', 'nestjs')])).toBeNull();
    expect(stackLayers([row('api', 'nestjs', 'postgresql')])).toBeNull();
  });
});
