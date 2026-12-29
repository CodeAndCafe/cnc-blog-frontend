import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateProjectBrief,
  getAboutCopy,
  hasAboutCopyLoaded,
  loadAboutCopy,
} from '@/lib/about/team-data';

describe('/about dynamic locale splitting and hydration seeding', () => {
  it('provides vi synchronously and dynamically loads en and ja on demand', async () => {
    assert.equal(hasAboutCopyLoaded('vi'), true);
    const viCopy = getAboutCopy('vi');
    assert.equal(viCopy.team.members.length, 3);

    // Dynamically import en and ja only when requested
    const enCopy = await loadAboutCopy('en');
    assert.equal(hasAboutCopyLoaded('en'), true);
    assert.equal(getAboutCopy('en'), enCopy);
    assert.ok(enCopy.hero.title.length > 0);

    const jaCopy = await loadAboutCopy('ja');
    assert.equal(hasAboutCopyLoaded('ja'), true);
    assert.equal(getAboutCopy('ja'), jaCopy);
    assert.ok(jaCopy.hero.title.length > 0);

    // Deterministic brief generator works across all 3 locales once loaded
    const briefEn = generateProjectBrief(
      'en',
      'web_product',
      'mvp_4_6w',
      'full_trio',
    );
    assert.ok(briefEn.copyText.includes('Technical Scope Brief'));

    const briefJa = generateProjectBrief(
      'ja',
      'realtime_platform',
      'sprint_2w',
      'full_trio',
    );
    assert.ok(briefJa.copyText.includes('技術スコープメモ'));
  });
});
