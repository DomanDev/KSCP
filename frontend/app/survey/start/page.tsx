'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import './page.css';

type FormState = {
  name: string;
  birth: string;
  phone: string;
  email: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

export default function SurveyStartPage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>({
    name: '',
    birth: '',
    phone: '',
    email: '',
  });

  const [submitErrors, setSubmitErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const formatBirth = (value: string) => {
    const numbers = value.replace(/\D/g, '').slice(0, 8);

    if (numbers.length <= 2) return numbers;
    if (numbers.length <= 4) return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
    return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4)}`;
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '').slice(0, 11);

    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 7) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
    return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7)}`;
  };

  const handleChange = (field: keyof FormState, value: string) => {
    let nextValue = value;

    if (field === 'birth') nextValue = formatBirth(value);
    if (field === 'phone') nextValue = formatPhone(value);

    setForm((prev) => ({
      ...prev,
      [field]: nextValue,
    }));

    setSubmitErrors([]);

    setFieldErrors((prev) => ({
      ...prev,
      [field]: '',
    }));
  };

  const validateField = (field: keyof FormState, value: string) => {
    const nameRegex = /^[가-힣a-zA-Z\s]+$/;
    const birthRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12][0-9]|3[01])\/\d{4}$/;
    const phoneRegex = /^01[0-9]-\d{3,4}-\d{4}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (field === 'name' && !nameRegex.test(value)) {
      return '이름은 한글 또는 영문으로만 입력해주세요.';
    }

    if (field === 'birth' && !birthRegex.test(value)) {
      return '생년월일 형식이 올바르지 않습니다.';
    }

    if (field === 'phone' && !phoneRegex.test(value)) {
      return '전화번호 형식이 올바르지 않습니다.';
    }

    if (field === 'email' && !emailRegex.test(value)) {
      return '올바른 이메일 형식을 입력해주세요.';
    }

    return '';
  };

  const handleBlur = (field: keyof FormState) => {
    const value = form[field];

    if (!value) return;

    const errorMessage = validateField(field, value);

    setFieldErrors((prev) => ({
      ...prev,
      [field]: errorMessage,
    }));
  };

  const validateForm = () => {
    const nextFieldErrors: FieldErrors = {
      name: validateField('name', form.name),
      birth: validateField('birth', form.birth),
      phone: validateField('phone', form.phone),
      email: validateField('email', form.email),
    };

    setFieldErrors(nextFieldErrors);

    return Object.values(nextFieldErrors).filter(Boolean) as string[];
  };

  const handleStartSurvey = () => {
    const errors = validateForm();

    if (errors.length > 0) {
      setSubmitErrors(errors);

      setForm({
        name: '',
        birth: '',
        phone: '',
        email: '',
      });

      return;
    }

    sessionStorage.setItem('surveyUser', JSON.stringify(form));
    router.push('/survey');
  };

  return (
    <main className="start-page">
      <section className="start-card">
        <h1>시작하기</h1>

        <p className="description">
          맞춤형 분석을 위해 아래 정보를 입력해주세요.
        </p>

        {submitErrors.length > 0 && (
          <div className="error-box">
            {submitErrors.map((error, index) => (
              <p key={index}>{error}</p>
            ))}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="name">이름</label>
          <input
            id="name"
            type="text"
            placeholder="이름을 입력하세요"
            value={form.name}
            className={fieldErrors.name ? 'input-error' : ''}
            onChange={(e) => handleChange('name', e.target.value)}
            onBlur={() => handleBlur('name')}
          />
          {fieldErrors.name && (
            <p className="field-error">{fieldErrors.name}</p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="birth">생년월일</label>
          <input
            id="birth"
            type="text"
            inputMode="numeric"
            placeholder="MM/DD/YYYY"
            value={form.birth}
            className={fieldErrors.birth ? 'input-error' : ''}
            onChange={(e) => handleChange('birth', e.target.value)}
            onBlur={() => handleBlur('birth')}
          />
          {fieldErrors.birth && (
            <p className="field-error">{fieldErrors.birth}</p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="phone">전화번호</label>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            placeholder="010-1234-5678"
            value={form.phone}
            className={fieldErrors.phone ? 'input-error' : ''}
            onChange={(e) => handleChange('phone', e.target.value)}
            onBlur={() => handleBlur('phone')}
          />
          {fieldErrors.phone && (
            <p className="field-error">{fieldErrors.phone}</p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="email">이메일 주소</label>
          <input
            id="email"
            type="email"
            placeholder="example@email.com"
            value={form.email}
            className={fieldErrors.email ? 'input-error' : ''}
            onChange={(e) => handleChange('email', e.target.value)}
            onBlur={() => handleBlur('email')}
          />
          {fieldErrors.email && (
            <p className="field-error">{fieldErrors.email}</p>
          )}
        </div>

        <button className="start-button" onClick={handleStartSurvey}>
          설문 시작하기
        </button>

        <button className="search-button" onClick={() => router.push('/search')}>
          기록 조회하기
        </button>

        <p className="secure-text">입력하신 정보는 안전하게 보호됩니다.</p>
      </section>
    </main>
  );
}