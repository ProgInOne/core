import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WebLanguageProvider } from '../language/language.tsx';
import { TEST_LANGUAGE } from '../test/render-app.tsx';
import { Markdown } from './Markdown.tsx';

function renderMd(text: string) {
  return render(
    <WebLanguageProvider kit={TEST_LANGUAGE}>
      <Markdown text={text} />
    </WebLanguageProvider>,
  );
}

describe('Markdown code fences', () => {
  it("labels the course language's fences by their key, output as 출력, others by their name", () => {
    renderMd('```demo\nx := 1\n```\n\n```text\n1\n```\n\n```sh\nls\n```');
    expect(screen.getByText('demo')).toBeInTheDocument();
    expect(screen.getByText('출력')).toBeInTheDocument();
    expect(screen.getByText('sh')).toBeInTheDocument();
  });
});
