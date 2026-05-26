'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import './page.css';

type UserInfo = {
  name: string;
  birth?: string;
  phone?: string;
  email?: string;
};

export default function SurveyCompletePage() {
  const router = useRouter();
  const [userName, setUserName] = useState('사용자');

  useEffect(() => {
    const savedUser = sessionStorage.getItem('surveyUser');

    if (savedUser) {
      const userInfo: UserInfo = JSON.parse(savedUser);
      setUserName(userInfo.name || '사용자');
    }
  }, []);

  return (
    <main className="complete-page">
      <section className="complete-content">
        <div className="check-circle">
          <span>✓</span>
        </div>

        <h1>제출이 완료되었습니다</h1>

        <p>
          {userName}님의 돌봄 계획 정보가 안전하게 저장되었습니다.
          <br />
          케어 담당자가 검토 후 연락드리겠습니다.
        </p>

        <button className="home-button" onClick={() => router.push('/')}>
          홈으로 돌아가기
        </button>

        <button className="record-button" onClick={() => router.push('/search')}>
          내 기록 확인하기
        </button>
      </section>
    </main>
  );
}