import { useState } from 'react';
import EnglishStudio from './EnglishStudio';
import './App.css';

export default function App() {
  const [studentName, setStudentName] = useState('Explorer');
  const [yearLevel, setYearLevel] = useState<3 | 4>(3);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', paddingTop: 20 }}>
      <div style={{ maxWidth: 760, margin: '0 auto 12px', padding: '0 24px', display: 'flex', gap: 12, alignItems: 'center' }}>
        <input
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          placeholder="Student Name"
          style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
        />
        <button onClick={() => setYearLevel(3)} style={{ fontWeight: yearLevel === 3 ? 700 : 400, padding: '6px 12px', borderRadius: 8 }}>
          Year 3
        </button>
        <button onClick={() => setYearLevel(4)} style={{ fontWeight: yearLevel === 4 ? 700 : 400, padding: '6px 12px', borderRadius: 8 }}>
          Year 4
        </button>
      </div>
      <EnglishStudio studentName={studentName || 'Explorer'} yearLevel={yearLevel} />
    </div>
  );
}