'use client';

import { useEffect, useState } from 'react';
import './page.css';

type UserInfo = {
  name: string;
  birth: string;
  phone: string;
  email: string;
};

type Medicine = {
  name: string;
  morning: boolean;
  lunch: boolean;
  dinner: boolean;
  bedtime: boolean;
};

export default function SurveyPage() {
  const totalSections = 6;
  const [section, setSection] = useState(1);

  const [userInfo, setUserInfo] = useState<UserInfo>({
    name: '',
    birth: '',
    phone: '',
    email: '',
  });

  const [section1, setSection1] = useState({
    gender: '',
    address: '',
    guardianName: '',
    guardianRelation: '',
    emergencyPhone: '',
  });

  const [section2, setSection2] = useState({
    diagnosis: '',
    mobility: '',
    skin: '',
    cognition: [] as string[],
  });

  const [section3, setSection3] = useState({
    mealType: '',
    swallowing: '',
    excretion: [] as string[],
  });

  const [section4, setSection4] = useState({
    medicines: Array.from({ length: 5 }, () => ({
      name: '',
      morning: false,
      lunch: false,
      dinner: false,
      bedtime: false,
    })) as Medicine[],
    medicineMethod: '',
    allergy: '',
  });

  const [section5, setSection5] = useState({
    equipments: [] as string[],
    wakeTime: '07:00',
    sleepTime: '22:00',
    breakfast: '08:00',
    lunch: '12:00',
    dinner: '18:00',
  });

  const [section6, setSection6] = useState({
    hospital: '',
    familyGoal: '',
  });

  useEffect(() => {
    const savedUser = sessionStorage.getItem('surveyUser');
    if (savedUser) setUserInfo(JSON.parse(savedUser));
  }, []);

  const progress = Math.round((section / totalSections) * 100);

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '').slice(0, 11);
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 7) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
    return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7)}`;
  };

  const toggleArrayValue = (array: string[], value: string) => {
    return array.includes(value)
      ? array.filter((item) => item !== value)
      : [...array, value];
  };

  const handleSubmit = () => {
    const surveyData = {
      userInfo,
      section1,
      section2,
      section3,
      section4,
      section5,
      section6,
    };

    console.log('제출 데이터:', surveyData);
    sessionStorage.setItem('surveyAnswers', JSON.stringify(surveyData));
    alert('설문이 제출되었습니다.');
    window.location.href = '/survey/complete';
  };

  return (
    <main className="survey-page">
      <section className="survey-container">
        <div className="progress-header">
          <span>섹션 {section} / {totalSections}</span>
          <span>{progress}%</span>
        </div>

        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>

        {section === 1 && (
          <section className="survey-card">
            <SectionTitle number={1} title="환자 및 보호자 정보" />

            <div className="summary-box">
              <SummaryRow label="성명" value={userInfo.name || '아무개'} />
              <SummaryRow label="생년월일" value={userInfo.birth || '11/11/1111'} />
              <SummaryRow label="연락처" value={userInfo.phone || '444-444-4444'} />
            </div>

            <FieldLabel required>성별</FieldLabel>
            <div className="option-grid">
              {['남성', '여성'].map((item) => (
                <RadioButton
                  key={item}
                  label={item}
                  selected={section1.gender === item}
                  onClick={() => setSection1({ ...section1, gender: item })}
                />
              ))}
            </div>

            <InputBlock
              label="실거주 주소"
              placeholder="예) 서울특별시 강남구 테헤란로 123"
              value={section1.address}
              onChange={(value) => setSection1({ ...section1, address: value })}
            />

            <div className="form-row">
              <InputBlock
                label="주 보호자 성명"
                placeholder="보호자 이름"
                value={section1.guardianName}
                onChange={(value) => setSection1({ ...section1, guardianName: value })}
              />
              <InputBlock
                label="보호자 관계"
                placeholder="예) 배우자, 자녀"
                value={section1.guardianRelation}
                onChange={(value) => setSection1({ ...section1, guardianRelation: value })}
              />
            </div>

            <InputBlock
              label="비상 연락처"
              placeholder="010-0000-0000"
              value={section1.emergencyPhone}
              onChange={(value) =>
                setSection1({ ...section1, emergencyPhone: formatPhone(value) })
              }
            />

            <button className="next-button" onClick={() => setSection(2)}>
              다음 →
            </button>
          </section>
        )}

        {section === 2 && (
          <section className="survey-card">
            <SectionTitle number={2} title="건강 및 신체 상태" />

            <InputBlock
              label="주요 진단명"
              placeholder="예) 뇌졸중, 파킨슨병, 당뇨병성 신경병증"
              value={section2.diagnosis}
              onChange={(value) => setSection2({ ...section2, diagnosis: value })}
            />

            <FieldLabel required>이동 능력</FieldLabel>
            {['자립 보행 가능', '지팡이 / 워커 사용', '휠체어 이용', '침상 와상 상태'].map(
              (item) => (
                <RadioButton
                  key={item}
                  full
                  label={item}
                  selected={section2.mobility === item}
                  onClick={() => setSection2({ ...section2, mobility: item })}
                />
              )
            )}

            <FieldLabel required>욕창 및 피부 상태</FieldLabel>
            {['깨끗함', '기저귀 발진 있음', '욕창 있음'].map((item) => (
              <RadioButton
                key={item}
                full
                label={item}
                selected={section2.skin === item}
                onClick={() => setSection2({ ...section2, skin: item })}
              />
            ))}

            <FieldLabel>치매 및 인지 상태 &#40;복수 선택 가능&#41;</FieldLabel>
            {['해당 없음', '건망증 심함', '가족을 잘 못 알아봄', '배회 증상', '공격적 행동 / 욕설'].map(
              (item) => (
                <CheckButton
                  key={item}
                  label={item}
                  selected={section2.cognition.includes(item)}
                  onClick={() =>
                    setSection2({
                      ...section2,
                      cognition: toggleArrayValue(section2.cognition, item),
                    })
                  }
                />
              )
            )}

            <ButtonRow prev={() => setSection(1)} next={() => setSection(3)} />
          </section>
        )}

        {section === 3 && (
          <section className="survey-card">
            <SectionTitle number={3} title="식사 및 배설 관리" />

            <div className="form-block">
              <FieldLabel>식사 형태</FieldLabel>
              <select
                value={section3.mealType}
                onChange={(e) => setSection3({ ...section3, mealType: e.target.value })}
              >
                <option value="">선택해주세요</option>
                <option value="일반식">일반식</option>
                <option value="죽식">죽식</option>
                <option value="미음">미음</option>
                <option value="경관식">경관식</option>
              </select>
            </div>

            <FieldLabel>삼킴 장애 여부</FieldLabel>
            {['없음', '가끔 걸림', '자주 걸림'].map((item) => (
              <RadioButton
                key={item}
                full
                label={item}
                selected={section3.swallowing === item}
                onClick={() => setSection3({ ...section3, swallowing: item })}
              />
            ))}

            <FieldLabel>배설 및 관 삽입 여부 &#40;복수 선택 가능&#41;</FieldLabel>
            {['화장실 스스로 이용', '기저귀 착용 중', '소변줄 (폴리 카테터)', '장루 (인공 항문)'].map(
              (item) => (
                <CheckButton
                  key={item}
                  label={item}
                  selected={section3.excretion.includes(item)}
                  onClick={() =>
                    setSection3({
                      ...section3,
                      excretion: toggleArrayValue(section3.excretion, item),
                    })
                  }
                />
              )
            )}

            <ButtonRow prev={() => setSection(2)} next={() => setSection(4)} />
          </section>
        )}

        {section === 4 && (
          <section className="survey-card">
            <SectionTitle number={4} title="투약 및 알레르기" />

            <FieldLabel>복용 중인 약물 목록 &#40;최대 5가지&#41;</FieldLabel>

            <div className="medicine-header">
              <span>약 이름</span>
              <span>아침</span>
              <span>점심</span>
              <span>저녁</span>
              <span>취침전</span>
            </div>

            {section4.medicines.map((medicine, index) => (
              <div className="medicine-row" key={index}>
                <input
                  type="text"
                  placeholder={`약 이름 ${index + 1}`}
                  value={medicine.name}
                  onChange={(e) => {
                    const next = [...section4.medicines];
                    next[index].name = e.target.value;
                    setSection4({ ...section4, medicines: next });
                  }}
                />
                {(['morning', 'lunch', 'dinner', 'bedtime'] as const).map((time) => (
                  <button
                    key={time}
                    type="button"
                    className={`small-check ${medicine[time] ? 'checked' : ''}`}
                    onClick={() => {
                      const next = [...section4.medicines];
                      next[index][time] = !next[index][time];
                      setSection4({ ...section4, medicines: next });
                    }}
                  />
                ))}
              </div>
            ))}

            <FieldLabel>약 복용 방법</FieldLabel>
            <div className="option-grid">
              {['알약 그대로 삼킴', '가루로 갈아서 복용'].map((item) => (
                <RadioButton
                  key={item}
                  label={item}
                  selected={section4.medicineMethod === item}
                  onClick={() => setSection4({ ...section4, medicineMethod: item })}
                />
              ))}
            </div>

            <InputBlock
              label="알레르기 정보"
              placeholder="예) 페니실린, 아스피린 알레르기 / 없음"
              value={section4.allergy}
              onChange={(value) => setSection4({ ...section4, allergy: value })}
            />

            <ButtonRow prev={() => setSection(3)} next={() => setSection(5)} />
          </section>
        )}

        {section === 5 && (
          <section className="survey-card">
            <SectionTitle number={5} title="가정 환경 및 생활 패턴" />

            <FieldLabel>보유 중인 장비 &#40;복수 선택 가능&#41;</FieldLabel>
            {['전동 침대', '에어 매트리스', '휠체어', '석션기 (흡인기)', '이동식 변기'].map(
              (item) => (
                <CheckButton
                  key={item}
                  label={item}
                  selected={section5.equipments.includes(item)}
                  onClick={() =>
                    setSection5({
                      ...section5,
                      equipments: toggleArrayValue(section5.equipments, item),
                    })
                  }
                />
              )
            )}

            <FieldLabel>기상 / 취침 시간</FieldLabel>
            <div className="form-row">
              <TimeBlock
                label="기상 시간"
                value={section5.wakeTime}
                onChange={(value) => setSection5({ ...section5, wakeTime: value })}
              />
              <TimeBlock
                label="취침 시간"
                value={section5.sleepTime}
                onChange={(value) => setSection5({ ...section5, sleepTime: value })}
              />
            </div>

            <FieldLabel>식사 시간</FieldLabel>
            <div className="form-row three">
              <TimeBlock
                label="아침"
                value={section5.breakfast}
                onChange={(value) => setSection5({ ...section5, breakfast: value })}
              />
              <TimeBlock
                label="점심"
                value={section5.lunch}
                onChange={(value) => setSection5({ ...section5, lunch: value })}
              />
              <TimeBlock
                label="저녁"
                value={section5.dinner}
                onChange={(value) => setSection5({ ...section5, dinner: value })}
              />
            </div>

            <ButtonRow prev={() => setSection(4)} next={() => setSection(6)} />
          </section>
        )}

        {section === 6 && (
          <section className="survey-card">
            <SectionTitle number={6} title="의료진 정보 및 가족의 목표" />

            <InputBlock
              label="주 이용 병원 / 주치의"
              placeholder="예) 서울대학교병원 신경과 홍길동 교수"
              value={section6.hospital}
              onChange={(value) => setSection6({ ...section6, hospital: value })}
            />

            <div className="form-block">
              <FieldLabel>가족이 바라는 돌봄 목표</FieldLabel>
              <textarea
                placeholder="예) 욕창이 더 악화되지 않도록 예방하고, 구강 위생을 꼼꼼히 관리해주셨으면 합니다."
                value={section6.familyGoal}
                onChange={(e) => setSection6({ ...section6, familyGoal: e.target.value })}
              />
            </div>

            <div className="button-row">
              <button className="prev-button" onClick={() => setSection(5)}>
                ← 이전
              </button>
              <button className="submit-button" onClick={handleSubmit}>
                제출하기 ✓
              </button>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

function SectionTitle({ number, title }: { number: number; title: string }) {
  return (
    <div className="section-title">
      <div className="section-number">{number}</div>
      <h1>{title}</h1>
    </div>
  );
}

function FieldLabel({
  children,
  required = false,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="field-label">
      {children} {required && <span>*</span>}
    </label>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function InputBlock({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="form-block">
      <FieldLabel>{label}</FieldLabel>
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function RadioButton({
  label,
  selected,
  onClick,
  full = false,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  full?: boolean;
}) {
  return (
    <button
      type="button"
      className={`option-card ${full ? 'full' : ''} ${selected ? 'selected' : ''}`}
      onClick={onClick}
    >
      <span className="radio-circle" />
      {label}
    </button>
  );
}

function CheckButton({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`option-card full ${selected ? 'selected' : ''}`}
      onClick={onClick}
    >
      <span className="checkbox-square" />
      {label}
    </button>
  );
}

function TimeBlock({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="time-block">
      <label>{label}</label>
      <input type="time" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function ButtonRow({ prev, next }: { prev: () => void; next: () => void }) {
  return (
    <div className="button-row">
      <button className="prev-button" onClick={prev}>
        ← 이전
      </button>
      <button className="next-button" onClick={next}>
        다음 →
      </button>
    </div>
  );
}