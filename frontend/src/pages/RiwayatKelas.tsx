import {
  CalendarDays,
  Clock,
  CalendarSync,
  TrashIcon,
} from "lucide-react";
import DetailSesi from "../components/DetailSesi";
import { useState, useEffect } from "react";

const formatLocalDate = (dateObj: Date) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default function RiwayatKelas() {
  const token = localStorage.getItem("token");
  const [riwayat, setRiwayat] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<any>(null);

  useEffect(() => {
    const fetchJadwal = async () => {
      try {
        const response = await fetch(
          "http://localhost:3000/api/murid/riwayat-kelas",
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          },
        );
        const data = await response.json();
        setRiwayat(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Gagal mengambil riwayat kelas:", error);
      }
    };
    fetchJadwal();
  }, [token]);

  const hitungSesi = (mulai: string, selesai: string, hariTarget: string) => {
    if (!mulai || !selesai || !hariTarget) return 0;

    const hariMap: Record<string, number> = {
      MINGGU: 0,
      SENIN: 1,
      SELASA: 2,
      RABU: 3,
      KAMIS: 4,
      JUMAT: 5,
      SABTU: 6,
    };
    const targetDay = hariMap[hariTarget.toUpperCase()];

    let count = 0;
    const current = new Date(mulai);
    const end = new Date(selesai);

    current.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    while (current <= end) {
      if (current.getDay() === targetDay) {
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    return count;
  };

  const formatTanggal = (tanggalString: string) => {
    if (!tanggalString) return "-";
    const date = new Date(tanggalString);
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  };

  const getStatusInfo = (kelas: any) => {
    if (kelas.status === "Batal") {
      return {
        label: "Dibatalkan",
        badgeClass: "bg-red-100 text-red-700",
        showIcon: false,
      };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(kelas.tanggal_mulai);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(kelas.tanggal_selesai);
    endDate.setHours(0, 0, 0, 0);

    if (kelas.status === "Selesai" || today > endDate) {
      return {
        label: "Selesai",
        badgeClass: "bg-slate-100 text-slate-600",
        showIcon: false,
      };
    }

    const tanggalAwalHitung =
      today < startDate ? kelas.tanggal_mulai : formatLocalDate(today);
    const sisaSesi = hitungSesi(
      tanggalAwalHitung,
      kelas.tanggal_selesai,
      kelas.hari_mengajar,
    );

    return {
      label: `Sisa ${sisaSesi} sesi lagi`,
      badgeClass: "bg-[#22C55E] text-white",
      showIcon: true,
    };
  };

  return (
    <>
      <div className="flex flex-col p-8">
        <div className="flex flex-col p-4">
          <h1 className="capitalize font-bold tracking-wide text-2xl">
            Daftar jadwal diambil
          </h1>
          <p>
            Berikut histori kelas yang pernah atau sedang anda ambil, jika ada
            konflik jadwal silahkan lakukan perubahan atau pembatalan.
          </p>
        </div>
        <div className="flex flex-col p-2 gap-3 w-full">
          {riwayat.length === 0 ? (
            <div className="p-4 text-center text-slate-500 font-bold">
              Belum ada riwayat kelas.
            </div>
          ) : (
            riwayat.map((kelas, index) => (
              <div
                key={kelas.id_penditem || index}
                className="flex flex-col bg-white border border-slate-200 shadow-sm rounded-xl mb-6 w-full"
              >
                <div className="flex flex-row p-6 items-start justify-between w-full">
                  <div className="flex flex-row items-center gap-4 min-w-[250px] w-1/3">
                    <div className="rounded-full w-16 h-16 bg-[#F4EFE6] shrink-0"></div>
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-xl font-bold capitalize text-slate-800">
                        {kelas.nama_guru}
                      </span>
                      <span className="font-bold uppercase text-[0.7rem] bg-[#F8EED2] rounded-md px-3 py-1 text-[#8A6D3B] tracking-wider mt-1">
                        {kelas.mata_pelajaran} {kelas.jenjang}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-[auto_auto] gap-x-16 gap-y-6 flex-1">
                    <div className="flex flex-col gap-1.5 items-start">
                      <div className="flex items-center gap-2 text-slate-400 font-semibold text-xs uppercase tracking-wider">
                        <CalendarDays className="w-4 h-4" />
                        Rentang
                      </div>
                      <span className="font-semibold text-sm text-slate-800">
                        {formatTanggal(kelas.tanggal_mulai)} -{" "}
                        {formatTanggal(kelas.tanggal_selesai)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 items-start">
                      <div className="flex items-center gap-2 text-slate-400 font-semibold text-xs uppercase tracking-wider">
                        <Clock className="w-4 h-4" />
                        Hari &amp; Jam
                      </div>
                      <span className="font-semibold text-sm text-slate-800 capitalize">
                        Setiap {kelas.hari_mengajar},{" "}
                        {kelas.jam_mulai_les?.substring(0, 5)} -{" "}
                        {kelas.jam_selesai_les?.substring(0, 5)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 items-start">
                      <div className="flex items-center gap-2 text-slate-400 font-semibold text-xs uppercase tracking-wider">
                        <CalendarSync className="w-4 h-4" />
                        Total Sesi
                      </div>
                      <span className="capitalize font-bold text-sm text-slate-800">
                        {kelas.total_sesi} sesi terjadwal
                      </span>
                    </div>
                  </div>
                  <TrashIcon className="w-6 h-6 text-slate-400 font-normal" />
                </div>

                <div className="w-full h-px bg-slate-200"></div>

                <div className="flex justify-between items-center px-6 py-4">
                  <div className="flex items-center gap-2 text-[#9A7B38] px-4 py-2 rounded-full text-sm font-bold">
                    {(() => {
                      const status = getStatusInfo(kelas);
                      return (
                        <div
                          className={`flex items-center gap-2 px-6 py-2 rounded-full text-sm font-bold ${status.badgeClass}`}
                        >
                          {status.showIcon && (
                            <CalendarSync className="w-4 h-4" />
                          )}
                          {status.label}
                        </div>
                      );
                    })()}
                  </div>

                  <button
                    onClick={() => setSelectedKelas(kelas)}
                    className="text-[#2D6A4F] font-bold text-sm hover:underline hover:text-[#1e4a36] transition-colors cursor-pointer"
                  >
                    Lihat Detail Sesi
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        {selectedKelas && (
          <DetailSesi
            kelas={selectedKelas}
            onClose={() => setSelectedKelas(null)}
          />
        )}
      </div>
    </>
  );
}
