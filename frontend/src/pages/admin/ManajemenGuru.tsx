import { useState, useEffect } from "react";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  BookOpen,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface Guru {
  id: number;
  nama: string;
  email: string;
  alamat?: string;
  pendidikan: string;
  status_verifikasi?: "Menunggu" | "Terverifikasi" | "Ditolak";
  catatan_verifikasi?: string | null;
  keahlian_mapel?: string | null;
  keahlian_ids?: string | null;
}

export default function ManajemenGuru() {
  const [searchQuery, setSearchQuery] = useState("");
  const [teachers, setTeachers] = useState<Guru[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedGuru, setSelectedGuru] = useState<Guru | null>(null);
  const [editingGuru, setEditingGuru] = useState<Guru | null>(null);
  const [catatanVerifikasi, setCatatanVerifikasi] = useState("");
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    nama: "",
    email: "",
    password: "",
    alamat: "",
    pendidikan: "",
  });

  const [editFormData, setEditFormData] = useState({
    nama: "",
    email: "",
    alamat: "",
    pendidikan: "",
  });

  const [dataKeahlian, setDataKeahlian] = useState<any[]>([]);
  const [selectedKeahlian, setSelectedKeahlian] = useState<number[]>([]);
  const [editKeahlian, setEditKeahlian] = useState<number[]>([]);

  const toggleKeahlian = (id: number) => {
    setSelectedKeahlian((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const toggleEditKeahlian = (id: number) => {
    setEditKeahlian((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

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

  useEffect(() => {
    const fetchKeahlian = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          "http://localhost:3000/api/admin/mata-pelajaran",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!response.ok) {
          throw new Error("Gagal mengambil data keahlian.");
        }

        const result = await response.json();
        setDataKeahlian(result.data);
      } catch (err) {
        console.log("Error fetching data keahlian: ", err);
      }
    };
    fetchKeahlian();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem("token");
      const payload = {
        ...formData,
        keahlian: selectedKeahlian,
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
      setSelectedKeahlian([]);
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

  const filteredTeachers = teachers.filter(
    (teacher) =>
      teacher.nama?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      teacher.email?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const openEditDialog = (teacher: Guru) => {
    setEditingGuru(teacher);
    setEditFormData({
      nama: teacher.nama || "",
      email: teacher.email || "",
      alamat: teacher.alamat || "",
      pendidikan: teacher.pendidikan || "",
    });
    const parsedIds = teacher.keahlian_ids
      ? teacher.keahlian_ids
          .split(",")
          .map((id) => Number(id.trim()))
          .filter((id) => !Number.isNaN(id))
      : [];
    setEditKeahlian(parsedIds);
  };

  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGuru) return;
    setIsEditSubmitting(true);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:3000/api/admin/guru/${editingGuru.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...editFormData,
            keahlian: editKeahlian,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Gagal memperbarui data guru");
      }

      alert("Data guru berhasil diperbarui!");
      setEditingGuru(null);
      fetchTeachers();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const handleDeleteGuru = async (teacher: Guru) => {
    const yakin = window.confirm(
      `Apakah Anda yakin ingin menghapus data guru ${teacher.nama}?`,
    );
    if (!yakin) return;

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:3000/api/admin/guru/${teacher.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Gagal menghapus data guru");
      }

      alert("Data guru berhasil dihapus!");
      fetchTeachers();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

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
                <Field>
                  <Label htmlFor="keahlian">Keahlian (Bisa pilih banyak)</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        className="w-full justify-between h-auto min-h-10 px-3 py-2 text-left font-normal"
                      >
                        <div className="flex flex-wrap gap-1">
                          {selectedKeahlian.length > 0 ? (
                            selectedKeahlian.map((id) => (
                              <Badge
                                key={id}
                                variant="secondary"
                                className="font-normal"
                              >
                                {dataKeahlian.find((k) => k.id === id)?.nama}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-muted-foreground">
                              Pilih keahlian...
                            </span>
                          )}
                        </div>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Cari mata pelajaran..." />
                        <CommandEmpty>Mapel tidak ditemukan.</CommandEmpty>
                        <CommandList>
                          <CommandGroup>
                            {dataKeahlian.map((item) => (
                              <CommandItem
                                key={item.id}
                                onSelect={() => toggleKeahlian(item.id)}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    selectedKeahlian.includes(item.id)
                                      ? "opacity-100"
                                      : "opacity-0",
                                  )}
                                />
                                {item.nama} ({item.jenjang})
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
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

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari nama atau email guru"
            className="pl-9 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Table Section */}
      <div className="border rounded-lg bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="w-[50px]">No</TableHead>
              <TableHead>Nama Pengajar</TableHead>
              <TableHead>Pendidikan Terakhir</TableHead>
              <TableHead>Keahlian Mengajar (Mapel)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mb-2" />
                    Memuat data guru...
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredTeachers.length > 0 ? (
              filteredTeachers.map((teacher, index) => (
                <TableRow key={teacher.id}>
                  <TableCell className="font-medium text-slate-500">
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-900">
                      {teacher.nama}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {teacher.email}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-medium">
                      {teacher.pendidikan || "Belum diatur"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {teacher.keahlian_mapel ? (
                      <div className="flex flex-wrap gap-1">
                        {teacher.keahlian_mapel.split(", ").map((mapel, i) => (
                          <Badge
                            key={i}
                            variant="outline"
                            className="bg-blue-50 text-blue-700 border-blue-200"
                          >
                            <BookOpen className="w-3 h-3 mr-1" />
                            {mapel}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-sm">
                        Belum ada mapel
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        teacher.status_verifikasi === "Terverifikasi"
                          ? "bg-green-50 text-green-700 border-green-200"
                          : teacher.status_verifikasi === "Ditolak"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                      }
                    >
                      {teacher.status_verifikasi || "Terverifikasi"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        title="Edit Data"
                        className="cursor-pointer"
                        onClick={() => openEditDialog(teacher)}
                      >
                        <Edit className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        title="Hapus Data"
                        className="cursor-pointer"
                        onClick={() => handleDeleteGuru(teacher)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-32 text-center text-muted-foreground"
                >
                  Tidak ada data guru yang ditemukan.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal Edit Data Guru */}
      <Dialog
        open={!!editingGuru}
        onOpenChange={(open) => {
          if (!open) setEditingGuru(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleEditSubmit}>
            <DialogHeader>
              <DialogTitle>Edit Data Guru</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <Field>
                <Label htmlFor="edit-nama">Nama Lengkap</Label>
                <Input
                  id="edit-nama"
                  name="nama"
                  value={editFormData.nama}
                  onChange={handleEditInputChange}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  name="email"
                  type="email"
                  value={editFormData.email}
                  onChange={handleEditInputChange}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="edit-alamat">Alamat</Label>
                <Input
                  id="edit-alamat"
                  name="alamat"
                  value={editFormData.alamat}
                  onChange={handleEditInputChange}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="edit-pendidikan">Pendidikan</Label>
                <Input
                  id="edit-pendidikan"
                  name="pendidikan"
                  value={editFormData.pendidikan}
                  onChange={handleEditInputChange}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="edit-keahlian">Keahlian Mengajar</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between h-auto min-h-10 px-3 py-2 text-left font-normal"
                    >
                      <div className="flex flex-wrap gap-1">
                        {editKeahlian.length > 0 ? (
                          editKeahlian.map((id) => (
                            <Badge
                              key={id}
                              variant="secondary"
                              className="font-normal"
                            >
                              {dataKeahlian.find((k) => k.id === id)?.nama ||
                                `Mapel #${id}`}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground">
                            Pilih keahlian...
                          </span>
                        )}
                      </div>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Cari mata pelajaran..." />
                      <CommandEmpty>Mapel tidak ditemukan.</CommandEmpty>
                      <CommandList>
                        <CommandGroup>
                          {dataKeahlian.map((item) => (
                            <CommandItem
                              key={item.id}
                              onSelect={() => toggleEditKeahlian(item.id)}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  editKeahlian.includes(item.id)
                                    ? "opacity-100"
                                    : "opacity-0",
                                )}
                              />
                              {item.nama} ({item.jenjang})
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </Field>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" type="button">
                  Batalkan
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isEditSubmitting}>
                {isEditSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Simpan Perubahan"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
