import React, { useState } from 'react';
import { Boxes, Lock } from 'lucide-react';
import { loginStaff } from '../services/api';
import { StaffUserPublic } from '../types/auth';

interface StaffLoginScreenProps {
  onLoginSuccess: (token: string, user: StaffUserPublic) => void;
}

export const StaffLoginScreen: React.FC<StaffLoginScreenProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await loginStaff(username, password);
      onLoginSuccess(data.access_token, data.user);
    } catch (err) {
      if (err instanceof TypeError) {
        setError('ไม่สามารถเชื่อมต่อ Backend API ได้ (กรุณาตรวจสอบว่า FastAPI รันอยู่ที่พอร์ต 8000)');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-700 to-sky-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/30">
            <Boxes className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-slate-900">Nongmook ERP</h1>
          <p className="text-xs text-slate-500">
            ระบบบริหารจัดการคลังสินค้าและเอกสารขายส่ง (สำหรับเจ้าหน้าที่ภายใน)
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold p-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">ชื่อผู้ใช้งาน (Username)</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="กรอก Username พนักงาน (เช่น admin, wh_staff1, sales_staff1)"
              className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-sky-500 outline-none"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">รหัสผ่าน (Password)</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่าน"
              className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-sky-500 outline-none"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">บัญชีเจ้าหน้าที่เริ่มต้นใน Database (รหัสผ่าน: 1234):</div>
            <div>
              • 👑 เจ้าของร้าน (Admin): <code className="font-mono font-bold text-sky-700">admin</code>
            </div>
            <div>
              • 📦 ฝ่ายคลังสินค้า (Warehouse): <code className="font-mono font-bold text-sky-700">wh_staff1</code>
            </div>
            <div>
              • 📄 ฝ่ายขายและเอกสาร (Sales): <code className="font-mono font-bold text-sky-700">sales_staff1</code>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-bold py-3 rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-sky-400" />
            <span>{loading ? 'กำลังตรวจสอบกับฐานข้อมูล...' : 'เข้าสู่ระบบหลังบ้าน (ERP)'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
