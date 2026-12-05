with open('src/pages/TriageReportsPage.jsx', 'r') as f:
    content = f.read()

old = (
    ") : isAdminKabupaten && report.status_terkini === 'Diterima' ? (\n"
    "                            <button\n"
    "                              onClick={() => openAction(report, 'process')}\n"
    "                              className=\"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95\"\n"
    "                              title=\"Proses laporan ke status Diproses\"\n"
    "                            >\n"
    "                              <Check className=\"w-3.5 h-3.5\" />\n"
    "                              Proses\n"
    "                            </button>\n"
    "                          ) : isAdminKabupaten && report.status_terkini === 'Diproses' ? (\n"
    "                            <button\n"
    "                              onClick={() => openAction(report, 'complete')}\n"
    "                              className=\"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95\"\n"
    "                              title=\"Tandai laporan selesai ditangani\"\n"
    "                            >\n"
    "                              <CheckCircle2 className=\"w-3.5 h-3.5\" />\n"
    "                              Selesai\n"
    "                            </button>\n"
    "                          ) : isAdminKabupaten && report.status_terkini === 'Selesai' ? ("
)

new_code = (
    ") : isAdminKabupaten && report.status_terkini === 'Diterima' ? (\n"
    "                            <span className=\"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-100 text-violet-700 text-xs font-semibold\">\n"
    "                              <span className=\"w-3.5 h-3.5\" />\n"
    "                              Diterima Kecamatan\n"
    "                            </span>\n"
    "                          ) : isAdminKabupaten && report.status_terkini === 'Diproses' ? (\n"
    "                            <span className=\"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-100 text-violet-700 text-xs font-semibold\">\n"
    "                              Diproses\n"
    "                            </span>\n"
    "                          ) : isAdminKabupaten && report.status_terkini === 'Selesai' ? (\n"
    "                            <span className=\"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-semibold\">\n"
    "                              <CheckCircle2 className=\"w-3.5 h-3.5\" />\n"
    "                              Diselesaikan Kecamatan\n"
    "                            </span>\n"
    "                          ) : null}"
)

if old in content:
    content = content.replace(old, new_code)
    with open('src/pages/TriageReportsPage.jsx', 'w') as f:
        f.write(content)
    print("Replaced successfully")
else:
    print("NOT FOUND")
    # Find the location
    idx = content.find("isAdminKabupaten && report.status_terkini === 'Diterima'")
    if idx >= 0:
        print("Found at index:", idx)
        print(content[idx:idx+500])
    else:
        print("NOT FOUND")