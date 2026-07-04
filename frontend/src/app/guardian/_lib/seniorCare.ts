export type SeniorTestId =
  | "go-no-go"
  | "corsi"
  | "trail-making"
  | "shape-copy"
  | "clock"
  | "maze";

export type SeniorTestDefinition = {
  id: SeniorTestId;
  name: string;
  shortName: string;
  domain: string;
  duration: string;
  icon: string;
  description: string;
  instructions: string[];
  criteria: string[];
  headerClassName: string;
  badgeClassName: string;
};

export type SeniorTestResult = {
  testId: SeniorTestId;
  score: number;
  maxScore: number;
  resultLabel: string;
  completedAt: string;
  durationSeconds: number;
  note: string;
};

type SeniorCareStore = Record<string, SeniorTestResult[]>;

export const SENIOR_CARE_STORAGE_KEY =
  "careadvisor:guardian:senior-care-results:v1";

export const SENIOR_CARE_UPDATED_EVENT = "careadvisor:senior-care-updated";

export const SENIOR_TEST_DEFINITIONS: SeniorTestDefinition[] = [
  {
    id: "go-no-go",
    name: "Go / No-Go",
    shortName: "반응 억제",
    domain: "주의력",
    duration: "1분",
    icon: "●",
    description:
      "초록 원은 눌러야 하고, 빨간 원은 기다리는 방식으로 반응 억제 능력을 확인합니다.",
    instructions: [
      "검사 환경의 소음과 방해 요소를 줄여 주세요.",
      "초록 신호에는 반응하고 빨간 신호에는 반응하지 않도록 설명합니다.",
      "정확도와 반응 지연 여부를 관찰해 기록합니다.",
    ],
    criteria: [
      "초록 신호에 맞게 반응했습니다.",
      "빨간 신호에서 반응을 멈췄습니다.",
      "검사 규칙을 끝까지 유지했습니다.",
      "충동적인 반복 반응이 적었습니다.",
    ],
    headerClassName:
      "bg-gradient-to-r from-emerald-500 to-emerald-300",
    badgeClassName:
      "border-emerald-200 bg-emerald-50 text-emerald-600",
  },
  {
    id: "corsi",
    name: "Corsi 블록",
    shortName: "순서 기억",
    domain: "기억력",
    duration: "3분",
    icon: "◇",
    description:
      "화면에 표시된 블록 순서를 기억하고 같은 순서로 선택하는 능력을 확인합니다.",
    instructions: [
      "블록이 표시되는 순서를 충분히 볼 수 있도록 합니다.",
      "표시가 끝난 뒤 동일한 순서로 선택하도록 안내합니다.",
      "순서 오류와 기억 가능한 최대 길이를 관찰합니다.",
    ],
    criteria: [
      "두 개 블록의 순서를 기억했습니다.",
      "세 개 블록의 순서를 기억했습니다.",
      "네 개 이상의 블록 순서를 일부 기억했습니다.",
      "반복 시행에서도 집중을 유지했습니다.",
    ],
    headerClassName:
      "bg-gradient-to-r from-violet-500 to-purple-400",
    badgeClassName:
      "border-violet-200 bg-violet-50 text-violet-600",
  },
  {
    id: "trail-making",
    name: "Trail Making",
    shortName: "연결 검사",
    domain: "실행 기능",
    duration: "2분",
    icon: "◉",
    description:
      "숫자와 문자를 순서대로 연결하며 시각 탐색과 주의 전환 능력을 확인합니다.",
    instructions: [
      "시작 지점과 연결 순서를 먼저 설명합니다.",
      "숫자 또는 문자 순서를 건너뛰지 않도록 안내합니다.",
      "완료 시간과 잘못 연결한 횟수를 기록합니다.",
    ],
    criteria: [
      "순서를 이해하고 시작했습니다.",
      "대상을 빠뜨리지 않고 탐색했습니다.",
      "오류를 스스로 인지하고 수정했습니다.",
      "과제를 끝까지 수행했습니다.",
    ],
    headerClassName: "bg-gradient-to-r from-blue-500 to-blue-400",
    badgeClassName: "border-blue-200 bg-blue-50 text-blue-600",
  },
  {
    id: "shape-copy",
    name: "도형 따라 그리기",
    shortName: "도형 모사",
    domain: "시공간 인식",
    duration: "2분",
    icon: "✎",
    description:
      "교차된 도형을 보고 따라 그리며 시공간 구성 능력과 손의 협응을 확인합니다.",
    instructions: [
      "원본 도형을 충분히 볼 수 있도록 배치합니다.",
      "지우거나 다시 그리는 행동을 제한하지 않습니다.",
      "형태, 위치, 선의 연결 상태를 기준으로 관찰합니다.",
    ],
    criteria: [
      "도형의 전체 형태를 인식했습니다.",
      "선의 방향과 위치를 비슷하게 표현했습니다.",
      "도형의 주요 교차 지점을 표현했습니다.",
      "과제를 중단하지 않고 완성했습니다.",
    ],
    headerClassName:
      "bg-gradient-to-r from-amber-500 to-yellow-400",
    badgeClassName:
      "border-amber-200 bg-amber-50 text-amber-600",
  },
  {
    id: "clock",
    name: "시계 그리기",
    shortName: "시계 표현",
    domain: "시공간 인식",
    duration: "3분",
    icon: "◷",
    description:
      "시계 원, 숫자, 시곗바늘을 그리며 시공간 구성과 종합 인지 기능을 확인합니다.",
    instructions: [
      "빈 종이에 시계 모양을 그리도록 안내합니다.",
      "1부터 12까지 숫자를 적게 합니다.",
      "안내된 시간을 시곗바늘로 표시하게 합니다.",
    ],
    criteria: [
      "시계 원을 표현했습니다.",
      "숫자 1부터 12를 대부분 적었습니다.",
      "숫자의 위치를 적절하게 배치했습니다.",
      "안내한 시간의 시곗바늘을 표현했습니다.",
    ],
    headerClassName: "bg-gradient-to-r from-pink-500 to-pink-400",
    badgeClassName: "border-pink-200 bg-pink-50 text-pink-600",
  },
  {
    id: "maze",
    name: "미로 찾기",
    shortName: "경로 탐색",
    domain: "실행 기능",
    duration: "3분",
    icon: "✣",
    description:
      "출발점에서 도착점까지 벽을 피하며 경로 계획과 문제 해결 능력을 확인합니다.",
    instructions: [
      "출발 지점과 도착 지점을 설명합니다.",
      "선을 끊지 않고 길을 찾도록 안내합니다.",
      "막힌 길에서 돌아오는 행동과 완료 시간을 관찰합니다.",
    ],
    criteria: [
      "출발점과 도착점을 이해했습니다.",
      "막힌 경로를 인지했습니다.",
      "잘못된 경로에서 방향을 수정했습니다.",
      "도착점까지 과제를 완료했습니다.",
    ],
    headerClassName:
      "bg-gradient-to-r from-indigo-500 to-indigo-400",
    badgeClassName:
      "border-indigo-200 bg-indigo-50 text-indigo-600",
  },
];

export function isSeniorTestId(value: string | null): value is SeniorTestId {
  if (!value) {
    return false;
  }

  return SENIOR_TEST_DEFINITIONS.some((test) => test.id === value);
}

export function getSeniorTestDefinition(testId: SeniorTestId) {
  return SENIOR_TEST_DEFINITIONS.find((test) => test.id === testId);
}

export function getSeniorTestResults(
  patientId: string
): SeniorTestResult[] {
  const store = readSeniorCareStore();

  return [...(store[patientId] ?? [])].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );
}

export function saveSeniorTestResult(
  patientId: string,
  result: SeniorTestResult
) {
  if (typeof window === "undefined") {
    return;
  }

  const store = readSeniorCareStore();
  const previousResults = store[patientId] ?? [];

  store[patientId] = [
    result,
    ...previousResults.filter(
      (previousResult) => previousResult.testId !== result.testId
    ),
  ];

  window.localStorage.setItem(
    SENIOR_CARE_STORAGE_KEY,
    JSON.stringify(store)
  );

  window.dispatchEvent(
    new CustomEvent(SENIOR_CARE_UPDATED_EVENT, {
      detail: {
        patientId,
      },
    })
  );
}

export function getSeniorTestResult(
  patientId: string,
  testId: SeniorTestId
) {
  return getSeniorTestResults(patientId).find(
    (result) => result.testId === testId
  );
}

export function getSeniorCareOverallScore(
  results: SeniorTestResult[]
) {
  if (results.length !== SENIOR_TEST_DEFINITIONS.length) {
    return null;
  }

  const total = results.reduce(
    (sum, result) => sum + result.score,
    0
  );

  return Math.round(total / results.length);
}

export function getSeniorResultLabel(score: number) {
  if (score >= 80) {
    return "양호";
  }

  if (score >= 60) {
    return "관찰 필요";
  }

  return "추가 확인 필요";
}

function readSeniorCareStore(): SeniorCareStore {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const savedData = window.localStorage.getItem(
      SENIOR_CARE_STORAGE_KEY
    );

    if (!savedData) {
      return {};
    }

    const parsedData = JSON.parse(savedData) as SeniorCareStore;

    return parsedData ?? {};
  } catch {
    return {};
  }
}