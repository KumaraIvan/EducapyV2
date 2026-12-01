import { useState, useEffect } from "react";
import { Plus, Loader2, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";

interface Guru {
  id: number;
  nama: string;
  email: string;
  alamat?: string;
  pendidikan: string;
  status_verifikasi?: "Menunggu" | "Terverifikasi" | "Ditolak";
  catatan_verifikasi?: string | null;
}

export default function ManajemenGuru() {
  const [teachers, setTeachers] = useState<Guru[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedGuru, setSelectedGuru] = useState<Guru | null>(null);
  const [catatanVerifikasi, setCatatanVerifikasi] = useState("");
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    nama: "",
    email: "",
    password: "",
    alamat: "",
    pendidikan: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const fetchTeachers = async () => {
    setIsLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        "http://localhost:3000/api/admin/guru-terdaftar",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error(
          "Gagal mengambil data. Pastikan Anda login sebagai Admin.",
        );
      }

      const data = await response.json();
      setTeachers(data);
    } catch (err: any) {
      console.error("Error fetching data guru:", err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem("token");
      const payload = {
        ...formData,
      };

      const response = await fetch("http://localhost:3000/api/admin/guru", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Gagal mendaftarkan guru");
      }

      alert("Guru berhasil didaftarkan!");
      setFormData({
        nama: "",
        email: "",
        password: "",
        alamat: "",
        pendidikan: "",
      });
      fetchTeachers();
    } catch (err: any) {
      setError(err.message);
      alert("Error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifikasi = async (status: "Terverifikasi" | "Ditolak") => {
    if (!selectedGuru) return;
    setIsVerifying(true);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:3000/api/admin/guru/${selectedGuru.id}/verifikasi`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status_verifikasi: status,
            catatan_verifikasi: catatanVerifikasi,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Gagal memverifikasi guru");
      }

      alert(result.message);
      setSelectedGuru(null);
      setCatatanVerifikasi("");
      fetchTeachers();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const pendingTeachers = teachers.filter(
    (teacher) => teacher.status_verifikasi === "Menunggu",
  );

  return (
    <div className="p-8 mx-auto space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Manajemen Guru
          </h1>
          <p className="text-muted-foreground mt-1">
            Kelola data pengajar dan latar belakang pendidikan guru.
          </p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2 cursor-pointer">
              <Plus className="w-4 h-4" />
              Tambah Guru
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>Membuat Akun Guru</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <Field>
                  <Label htmlFor="nama">Nama Lengkap</Label>
                  <Input
                    id="nama"
                    name="nama"
                    value={formData.nama}
                    onChange={handleInputChange}
                    required
                  />
                </Field>
                <Field>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </Field>
                <Field>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                  />
                </Field>
                <Field>
                  <Label htmlFor="alamat">Alamat</Label>
                  <Input
                    id="alamat"
                    name="alamat"
                    value={formData.alamat}
                    onChange={handleInputChange}
                    required
                  />
                </Field>
                <Field>
                  <Label htmlFor="pendidikan">Pendidikan</Label>
                  <Input
                    id="pendidikan"
                    name="pendidikan"
                    placeholder="S1 Teknik Mesin - Institut Teknologi Bandung"
                    value={formData.pendidikan}
                    onChange={handleInputChange}
                    required
                  />
                </Field>
              </div>
              {error && (
                <p className="text-sm font-bold text-red-500">⚠️ {error}</p>
              )}
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save changes"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Section Verifikasi Calon Guru */}
      <div className="border rounded-xl bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#406749]" />
            <h2 className="font-bold text-lg text-slate-800">
              Antrean Verifikasi Guru
            </h2>
          </div>
          <Badge variant="secondary">
            {pendingTeachers.length} Menunggu
          </Badge>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat daftar verifikasi...
          </div>
        ) : pendingTeachers.length === 0 ? (
          <p className="text-sm text-slate-500 py-2">
            Belum ada akun guru yang menunggu verifikasi.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingTeachers.map((teacher) => (
              <div
                key={teacher.id}
                className="border border-slate-200 rounded-lg p-4 flex justify-between items-start gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900">{teacher.nama}</p>
                    <Badge className="bg-amber-100 text-amber-800 border-none">
                      {teacher.status_verifikasi}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-500">{teacher.email}</p>
                  <p className="text-xs text-slate-600">{teacher.pendidikan}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedGuru(teacher);
                    setCatatanVerifikasi(teacher.catatan_verifikasi || "");
                  }}
                >
                  Tinjau
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tinjau & Verifikasi Guru */}
      <Dialog
        open={!!selectedGuru}
        onOpenChange={(open) => {
          if (!open) setSelectedGuru(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Verifikasi Akun Guru</DialogTitle>
          </DialogHeader>
          {selectedGuru && (
            <div className="space-y-4 py-2">
              <div className="bg-slate-50 border rounded-lg p-3 space-y-1 text-sm">
                <p>
                  <span className="font-semibold">Nama:</span>{" "}
                  {selectedGuru.nama}
                </p>
                <p>
                  <span className="font-semibold">Email:</span>{" "}
                  {selectedGuru.email}
                </p>
                <p>
                  <span className="font-semibold">Alamat:</span>{" "}
                  {selectedGuru.alamat || "-"}
                </p>
                <p>
                  <span className="font-semibold">Pendidikan:</span>{" "}
                  {selectedGuru.pendidikan}
                </p>
              </div>
              <Field>
                <Label htmlFor="catatan_verifikasi">
                  Catatan / Pesan Status Verifikasi
                </Label>
                <Textarea
                  id="catatan_verifikasi"
                  placeholder="Tulis catatan verifikasi untuk guru (opsional)..."
                  value={catatanVerifikasi}
                  onChange={(e) => setCatatanVerifikasi(e.target.value)}
                />
              </Field>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="destructive"
              disabled={isVerifying}
              onClick={() => handleVerifikasi("Ditolak")}
              className="cursor-pointer"
            >
              <XCircle className="w-4 h-4 mr-1" />
              Tolak
            </Button>
            <Button
              type="button"
              disabled={isVerifying}
              onClick={() => handleVerifikasi("Terverifikasi")}
              className="bg-[#406749] hover:bg-[#2d4a34] cursor-pointer"
            >
              {isVerifying ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-1" />
              )}
              Setujui
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
