import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, GraduationCap } from "lucide-react";
import logo from "@/assets/logo-educapy 1.png";

export default function RegisterGuru() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    nama: "",
    email: "",
    password: "",
    alamat: "",
    pendidikan: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (
      !formData.nama.trim() ||
      !formData.email.trim() ||
      !formData.password.trim() ||
      !formData.alamat.trim() ||
      !formData.pendidikan.trim()
    ) {
      setError("Semua form wajib diisi!");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        "http://localhost:3000/api/auth/register-guru",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Registrasi gagal");
      }

      localStorage.setItem("token", result.token);
      setIsSubmitted(true);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(String(err));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#f8fafc] items-center justify-center p-5">
      <div className="flex w-full max-w-5xl min-h-[600px] bg-white rounded-3xl shadow-xl overflow-hidden">
        <div className="hidden md:flex flex-col justify-center items-center bg-slate-200 p-20">
          <img src={logo} alt="logo-educapy" className="w-48 h-48 " />
          <h1 className="capitalize text-2xl tracking-[1.2] font-bold text-center">
            selamat datang di EduCapy!
          </h1>
        </div>
        <div className="w-full md:w-1/2 p-8 flex flex-col justify-center overflow-y-auto">
          {isSubmitted ? (
            <div className="flex flex-col items-center text-center gap-4 py-6">
              <div className="rounded-full p-4 bg-[#FFE17A]">
                <Clock className="w-10 h-10 text-[#715C00]" />
              </div>
              <h2 className="text-2xl font-bold text-slate-800">
                Pendaftaran Guru Berhasil
              </h2>
              <p className="text-slate-600 text-sm max-w-sm">
                Akun kamu sudah terdaftar dan saat ini berstatus{" "}
                <span className="font-bold text-[#8C4E2D]">
                  Menunggu Verifikasi
                </span>
                . Kamu bisa mengatur jadwal setelah admin memverifikasi profilmu.
              </p>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="mt-4 px-6 py-3 bg-[#406749] text-white font-bold rounded-lg hover:bg-[#2d4a34] cursor-pointer"
              >
                Ke Halaman Masuk
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                <GraduationCap className="w-8 h-8" /> Daftar sebagai Guru
              </h2>
              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                <div>
                  <label htmlFor="nama" className="text-md font-bold">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    id="nama"
                    placeholder="Budi Santoso"
                    required
                    className="w-full mt-2 p-3 border border-slate-300 rounded-lg bg-slate-50"
                    value={formData.nama}
                    onChange={(e) =>
                      setFormData({ ...formData, nama: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="email" className="text-md font-bold">
                    Email
                  </label>
                  <input
                    type="email"
                    id="email"
                    placeholder="budi@gmail.com"
                    required
                    className="w-full mt-2 p-3 border border-slate-300 rounded-lg bg-slate-50"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="password" className="text-md font-bold">
                    Password
                  </label>
                  <input
                    type="password"
                    id="password"
                    placeholder="masukkan passwordmu"
                    required
                    className="w-full mt-2 p-3 border border-slate-300 rounded-lg bg-slate-50"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="alamat" className="text-md font-bold">
                    Alamat
                  </label>
                  <input
                    type="text"
                    id="alamat"
                    placeholder="Jalan Ciumbuleuit No. 94"
                    required
                    className="w-full mt-2 p-3 border border-slate-300 rounded-lg bg-slate-50"
                    value={formData.alamat}
                    onChange={(e) =>
                      setFormData({ ...formData, alamat: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="pendidikan" className="text-md font-bold">
                    Pendidikan Terakhir
                  </label>
                  <input
                    type="text"
                    id="pendidikan"
                    placeholder="S1 Pendidikan Matematika - UPI"
                    required
                    className="w-full mt-2 p-3 border border-slate-300 rounded-lg bg-slate-50"
                    value={formData.pendidikan}
                    onChange={(e) =>
                      setFormData({ ...formData, pendidikan: e.target.value })
                    }
                  />
                </div>

                {error && (
                  <p className="text-sm font-bold text-red-500">⚠️ {error}</p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-4 w-full py-3 bg-[#406749] text-white font-bold rounded-lg hover:bg-[#2d4a34] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isLoading ? "Memproses.." : "Daftar →"}
                </button>
              </form>
              <p className="mt-5 text-center text-sm text-slate-500">
                Sudah punya akun?{" "}
                <span
                  onClick={() => navigate("/login")}
                  className="text-[#406749] font-bold cursor-pointer hover:underline"
                >
                  Masuk di sini.
                </span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
