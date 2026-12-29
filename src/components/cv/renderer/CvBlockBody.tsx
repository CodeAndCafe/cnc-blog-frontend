'use client';

import React from 'react';

import {
  AppleBentoBlock,
  CredentialsBarBlock,
  ImpactSpotlightBlock,
  QuoteManifestoBlock,
  TechStackBlock,
} from './AppleBlockRenderers';
import type { CvChromeCopy } from './chrome';
import {
  CalloutBlock,
  CustomCardsBlock,
  EducationBlock,
  ExperienceBlock,
  GalleryBlock,
  LinksBlock,
  MetricsBlock,
  ProjectsBlock,
  RichCanvasBlock,
  SkillsBlock,
} from './ClassicBlockRenderers';

import type { ICvBlock } from '@/types/model/cv';

export function CvBlockBody({
  block,
  copy,
  displayName,
}: {
  block: ICvBlock;
  copy: CvChromeCopy;
  displayName: string;
}) {
  const data = (block.data || {}) as Record<string, unknown>;

  switch (block.type) {
    case 'apple_bento':
      return <AppleBentoBlock data={data} />;
    case 'impact_spotlight':
      return <ImpactSpotlightBlock data={data} copy={copy} />;
    case 'tech_stack':
      return <TechStackBlock data={data} copy={copy} />;
    case 'quote_manifesto':
      return <QuoteManifestoBlock data={data} />;
    case 'credentials_bar':
      return (
        <CredentialsBarBlock data={data} span={block.span} copy={copy} />
      );
    case 'rich_canvas':
      return <RichCanvasBlock data={data} copy={copy} />;
    case 'experience':
      return <ExperienceBlock data={data} />;
    case 'projects':
      return (
        <ProjectsBlock
          data={data}
          span={block.span}
          displayName={displayName}
        />
      );
    case 'skills':
      return <SkillsBlock data={data} />;
    case 'education':
      return <EducationBlock data={data} />;
    case 'metrics':
      return <MetricsBlock data={data} span={block.span} />;
    case 'gallery':
      return (
        <GalleryBlock
          data={data}
          span={block.span}
          copy={copy}
          displayName={displayName}
        />
      );
    case 'callout':
      return <CalloutBlock data={data} />;
    case 'links':
      return <LinksBlock data={data} />;
    case 'custom_cards':
      return <CustomCardsBlock data={data} span={block.span} copy={copy} />;
    default:
      return null;
  }
}
