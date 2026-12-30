import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const styles=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
const presets=['wood','concrete','metal','glass','grass','asphalt'];

for(const preset of presets){
  assert.ok(main.includes('data-material-preset="'+preset+'"'),'Missing material UI preset '+preset);
  assert.ok(main.includes(preset+':{'),'Missing material definition '+preset);
}
assert.match(main,/function createMaterialPresetTexture\(preset\)/);
assert.match(main,/function createMaterialPreset\(preset\)/);
assert.match(main,/new THREE\.CanvasTexture\(canvas\)/);
assert.match(main,/texture\.repeat\.set\(preset==='wood'\?2:3,preset==='wood'\?2:3\)/);
assert.ok(main.includes('value<0||value>1'),'Material property bounds are missing');
assert.ok(main.includes('id="material-roughness"'),'Roughness control is missing');
assert.ok(main.includes('id="material-metalness"'),'Metalness control is missing');
assert.match(main,/data-color="#e8edf8"[^>]*><\/button>/,'Last color swatch must be a closed button');
assert.ok(main.includes("case 'set_material_preset'"),'MCP preset route is missing');
assert.ok(main.includes("case 'set_material_properties'"),'MCP properties route is missing');
assert.ok(styles.includes('.material-presets'),'Material preset styles are missing');
assert.ok(styles.includes('.material-tuning'),'Material tuning styles are missing');

console.log('Material preset checks passed; '+presets.length+' presets, bounded controls and UI verified.');
