import { createContext, useContext, type ReactNode } from 'react';

/**
 * What the shared screens need to know about the app's language (third extraction 3b; the
 * server's `LanguageKit` is its pair). Each stage adds what its screens use (3b-1 the first
 * screens, 3b-2 the course list); the practice and lesson screens (3b-3) add the rest of
 * docs/design/third-extraction.md.
 */
export interface WebLanguageKit {
  exercises: {
    /** Exercise type names (mistake notes, set review, item header, assessment result). */
    typeLabels: Readonly<Record<string, string>>;
  };
  /**
   * Where code exercises run; must match the server's `RunSource`. `client`: the browser runs
   * the learner's code and sends the run with the answer (and the tutor may see the last run).
   */
  run: { kind: 'client' } | { kind: 'server' };
  codeLanguage: {
    /** Highlighting key of an exercise snippet in a course language (`null`: plain). */
    keyOf: (courseLang: string | null, code: string) => string | null;
    /** Highlighting key of a Markdown code fence (`javascript` → `js`); `null`: not code of this language. */
    fenceKey: (lang: string) => string | null;
    /** Names of the course languages in the course list (`go` → "Go"); the API leaves them open. */
    courseLabels: Readonly<Record<string, string>>;
  };
  /** Wording that depends on the language; missing entries use `DEFAULT_TEXTS`. */
  texts?: Partial<WebKitTexts>;
}

export interface WebKitTexts {
  /** 설정 > 학습 방식 > 자동 완성. */
  autocompleteDescription: string;
  /** 설정 > 화면 > 실습 작업대. */
  workbenchLight: string;
  workbenchDark: string;
  /** 개념 상세: the link to the concept's reference page ("MDN 문서"). */
  referenceDocs: string;
}

export const DEFAULT_TEXTS: WebKitTexts = {
  autocompleteDescription:
    '입력하는 동안 이름과 키워드를 제안해요. 처음 배울 때는 직접 끝까지 써 보는 편이 문법을 익히는 데 도움이 돼서 기본으로 꺼 두었어요.',
  workbenchLight: '밝은 바탕의 코드 에디터 (기본)',
  workbenchDark: '코드 문제의 에디터와 실행 결과만 어둡게',
  referenceDocs: '참고 문서',
};

/** A keyboard shortcut line of the help dialog (`mod` is ⌘ on Apple platforms, Ctrl elsewhere). */
export interface ShortcutItem {
  keys: readonly (readonly string[])[];
  action: string;
}

/** App-specific additions to shared screens. */
export interface WebKitExtensions {
  /** Settings sections of this app only (e.g. Go "Go 실행 환경"), listed after "AI". */
  settingsMenu?: readonly { to: string; label: string }[];
  /** Shortcut lines added to a group of the help dialog, by group title ("학습 화면", "문제"…). */
  shortcutItems?: readonly { group: string; items: readonly ShortcutItem[] }[];
}

interface WebLanguageValue {
  kit: WebLanguageKit;
  texts: WebKitTexts;
  extensions: WebKitExtensions;
}

const LanguageContext = createContext<WebLanguageValue | null>(null);

/** Gives shared screens the app's language. Wrap the app's root layout once. */
export function WebLanguageProvider({
  kit,
  extensions = {},
  children,
}: {
  kit: WebLanguageKit;
  extensions?: WebKitExtensions;
  children: ReactNode;
}) {
  return (
    <LanguageContext value={{ kit, texts: { ...DEFAULT_TEXTS, ...kit.texts }, extensions }}>
      {children}
    </LanguageContext>
  );
}

/** The app's language; throws outside `WebLanguageProvider` (a missing provider is a wiring bug). */
export function useWebLanguage(): WebLanguageValue {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error('useWebLanguage: wrap the app in <WebLanguageProvider kit={…}>');
  }
  return value;
}

/** Name of an exercise type, or `fallback` for a type this app does not know. */
export function useTypeLabel(): (type: string, fallback?: string) => string {
  const { typeLabels } = useWebLanguage().kit.exercises;
  return (type, fallback = type) => typeLabels[type] ?? fallback;
}
