"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Heart } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const ZONA_WAKTU = "Asia/Jakarta";
const UKURAN_HALAMAN = 1000;

function hariIniDiJakarta(sekarang) {
  const bagian = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_WAKTU,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(sekarang);
  const nilai = Object.fromEntries(bagian.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(nilai.year), Number(nilai.month) - 1, Number(nilai.day)));
}

function tambahHari(tanggal, jumlah) {
  const hasil = new Date(tanggal);
  hasil.setUTCDate(hasil.getUTCDate() + jumlah);
  return hasil;
}

function tanggalLabel(tanggal, opsi = {}) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    ...opsi,
  }).format(tanggal);
}

function rentangMinggu(tanggalAwal) {
  return Array.from({ length: 7 }, (_, hari) => tambahHari(tanggalAwal, hari));
}

function kunciBulanHari(tanggal) {
  const bagian = String(tanggal || "").slice(0, 10).split("-").map(Number);
  const bulan = bagian[1];
  const hari = bagian[2];
  if (!bulan || !hari) return null;
  return bulan + "-" + hari;
}

function KelompokMinggu({ judul, hari, perayaan, tanggalSekarang }) {
  const hariDenganPerayaan = hari
    .map((tanggal) => ({
      tanggal,
      pasangan: perayaan.get((tanggal.getUTCMonth() + 1) + "-" + tanggal.getUTCDate()) || [],
    }))
    .filter((item) => item.pasangan.length > 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">{judul}</h2>
          <p className="text-sm text-neutral-500">
            {tanggalLabel(hari[0], { day: "numeric", month: "long" })}–
            {tanggalLabel(hari[6], { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <Badge variant="secondary">
          {hariDenganPerayaan.reduce((jumlah, item) => jumlah + item.pasangan.length, 0)} pasangan
        </Badge>
      </div>

      {hariDenganPerayaan.length ? (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="divide-y divide-neutral-100">
            {hariDenganPerayaan.flatMap(({ tanggal, pasangan }) => {
              const isoTanggal = tanggal.toISOString().slice(0, 10);
              const hariIni = isoTanggal === tanggalSekarang.toISOString().slice(0, 10);
              return pasangan.map((pasanganData) => (
                <div
                  key={isoTanggal + "-" + pasanganData.id}
                  className="grid gap-3 px-4 py-4 sm:grid-cols-[160px_1fr] sm:px-5"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                      <span className="text-[10px] leading-none uppercase">
                        {tanggalLabel(tanggal, { month: "short" })}
                      </span>
                      <span className="mt-0.5 text-base font-semibold leading-none tabular-nums">
                        {tanggal.getUTCDate()}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium capitalize text-neutral-900">
                        {tanggalLabel(tanggal, { weekday: "long" })}
                      </p>
                      {hariIni ? <Badge variant="outline">Hari ini</Badge> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-neutral-700">
                    <Heart className="size-4 shrink-0 text-rose-500" />
                    <span>{pasanganData.nama}</span>
                  </div>
                </div>
              ));
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-5 py-8 text-center">
          <Heart className="mx-auto size-5 text-neutral-400" />
          <p className="mt-2 text-sm text-neutral-500">
            Belum ada ulang tahun perkawinan pada rentang ini.
          </p>
        </div>
      )}
    </section>
  );
}

export default function UlangTahunPerkawinan() {
  const [sekarang, setSekarang] = useState(null);
  const [anggota, setAnggota] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState(false);

  useEffect(() => {
    let aktif = true;
    const perbaruiWaktu = () => {
      if (aktif) setSekarang(new Date());
    };
    perbaruiWaktu();
    const timer = window.setInterval(perbaruiWaktu, 60000);

    return () => {
      aktif = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    async function muatAnggota() {
      const semuaAnggota = [];
      for (let awal = 0; ; awal += UKURAN_HALAMAN) {
        const { data, error, count } = await supabase
          .from("anggota")
          .select(
            "id, keluarga_id, nama_lengkap, tanggal_menikah, status_menikah, keluarga(nama_kepala_keluarga)",
            { count: "exact" },
          )
          .order("nama_lengkap")
          .range(awal, awal + UKURAN_HALAMAN - 1);

        if (error) {
          if (aktif) {
            setGalat(true);
            setMemuat(false);
          }
          return;
        }

        semuaAnggota.push(...(data || []));
        if (
          !data?.length ||
          (count !== null && semuaAnggota.length >= count) ||
          (count === null && data.length < UKURAN_HALAMAN)
        ) {
          break;
        }
      }

      if (aktif) {
        setAnggota(
          semuaAnggota.filter(
            (orang) => orang.status_menikah === "Sudah" && orang.tanggal_menikah,
          ),
        );
        setMemuat(false);
      }
    }

    muatAnggota();
    return () => {
      aktif = false;
    };
  }, []);

  const minggu = useMemo(() => {
    if (!sekarang) return null;
    const hariIni = hariIniDiJakarta(sekarang);
    const mingguIni = tambahHari(hariIni, -hariIni.getUTCDay());
    return {
      tanggalSekarang: hariIni,
      ini: rentangMinggu(mingguIni),
      depan: rentangMinggu(tambahHari(mingguIni, 7)),
    };
  }, [sekarang]);

  const perayaan = useMemo(() => {
    const perKeluarga = new Map();
    for (const orang of anggota) {
      const kunciTanggal = kunciBulanHari(orang.tanggal_menikah);
      if (!kunciTanggal) continue;
      const kunciPasangan = orang.keluarga_id + "-" + orang.tanggal_menikah;
      if (!perKeluarga.has(kunciPasangan)) {
        perKeluarga.set(kunciPasangan, {
          id: kunciPasangan,
          kunciTanggal,
          namaKepalaKeluarga: orang.keluarga?.nama_kepala_keluarga || "",
          namaAnggota: [],
        });
      }
      const dataPasangan = perKeluarga.get(kunciPasangan);
      if (!dataPasangan.namaAnggota.includes(orang.nama_lengkap)) {
        dataPasangan.namaAnggota.push(orang.nama_lengkap);
      }
    }

    const daftar = new Map();
    for (const pasangan of perKeluarga.values()) {
      const nama = pasangan.namaAnggota.length
        ? pasangan.namaAnggota.join(" & ")
        : pasangan.namaKepalaKeluarga;
      const data = { id: pasangan.id, nama };
      if (!daftar.has(pasangan.kunciTanggal)) daftar.set(pasangan.kunciTanggal, []);
      daftar.get(pasangan.kunciTanggal).push(data);
    }
    return daftar;
  }, [anggota]);

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 p-4 sm:p-8">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-5 text-neutral-500" />
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Ulang Tahun Perkawinan
          </h1>
        </div>
        <p className="text-sm text-neutral-500">
          Jadwal diperbarui otomatis mengikuti waktu Palangka Raya.
        </p>
      </div>

      {memuat ? (
        <div className="space-y-8">
          <Skeleton className="h-8 w-52 bg-neutral-100" />
          <Skeleton className="h-48 w-full bg-neutral-100" />
          <Skeleton className="h-48 w-full bg-neutral-100" />
        </div>
      ) : galat ? (
        <div className="rounded-xl border border-neutral-200 bg-white px-5 py-8 text-center">
          <p className="text-sm text-neutral-600">
            Data ulang tahun perkawinan gagal dimuat. Coba muat ulang halaman.
          </p>
        </div>
      ) : minggu ? (
        <div className="space-y-10">
          <KelompokMinggu
            judul="Minggu ini"
            hari={minggu.ini}
            perayaan={perayaan}
            tanggalSekarang={minggu.tanggalSekarang}
          />
          <KelompokMinggu
            judul="Minggu depan"
            hari={minggu.depan}
            perayaan={perayaan}
            tanggalSekarang={minggu.tanggalSekarang}
          />
        </div>
      ) : null}
    </main>
  );
}
