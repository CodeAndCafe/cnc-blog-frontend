'use client';

import React from 'react';

import {
  AppleBentoEditor,
  ImpactSpotlightEditor,
} from './editor/AppleShowcaseEditors';
import {
  CredentialsBarEditor,
  QuoteManifestoEditor,
  TechStackEditor,
} from './editor/AppleSpecEditors';
import {
  EducationEditor,
  ExperienceEditor,
  ProjectsEditor,
  RichCanvasEditor,
  SkillsEditor,
} from './editor/CareerBlockEditors';
import {
  CalloutEditor,
  CustomCardsEditor,
  GalleryEditor,
  LinksEditor,
  MetricsEditor,
} from './editor/ContentBlockEditors';

import type { ICvBlock } from '@/types/model/cv';

export { InlineImageField } from './editor/shared';

interface CvBlockEditorProps {
  block: ICvBlock;
  onChangeData: (nextData: Record<string, unknown>) => void;
}

export default function CvBlockEditor({
  block,
  onChangeData,
}: CvBlockEditorProps) {
  const data = (block.data || {}) as Record<string, unknown>;

  switch (block.type) {
    case 'apple_bento':
      return <AppleBentoEditor data={data} onChangeData={onChangeData} />;

    case 'impact_spotlight':
      return <ImpactSpotlightEditor data={data} onChangeData={onChangeData} />;

    case 'tech_stack':
      return <TechStackEditor data={data} onChangeData={onChangeData} />;

    case 'quote_manifesto':
      return <QuoteManifestoEditor data={data} onChangeData={onChangeData} />;

    case 'credentials_bar':
      return <CredentialsBarEditor data={data} onChangeData={onChangeData} />;

    case 'rich_canvas':
      return (
        <RichCanvasEditor
          blockTitle={block.title}
          data={data}
          onChangeData={onChangeData}
        />
      );

    case 'experience':
      return <ExperienceEditor data={data} onChangeData={onChangeData} />;

    case 'projects':
      return <ProjectsEditor data={data} onChangeData={onChangeData} />;

    case 'skills':
      return <SkillsEditor data={data} onChangeData={onChangeData} />;

    case 'education':
      return <EducationEditor data={data} onChangeData={onChangeData} />;

    case 'metrics':
      return <MetricsEditor data={data} onChangeData={onChangeData} />;

    case 'gallery':
      return <GalleryEditor data={data} onChangeData={onChangeData} />;

    case 'callout':
      return <CalloutEditor data={data} onChangeData={onChangeData} />;

    case 'links':
      return <LinksEditor data={data} onChangeData={onChangeData} />;

    case 'custom_cards':
      return <CustomCardsEditor data={data} onChangeData={onChangeData} />;

    default:
      return null;
  }
}
