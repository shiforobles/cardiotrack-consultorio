# CardioTrack · consultorio

CardioTrack para un consultorio cardiológico chico: médicos, técnica y secretaría trabajando el mismo día sobre la misma ficha. Es la base de desarrollo elegida el 17/12/2026 (la propuesta de rediseño de Claude).

Por ahora funciona con datos inventados guardados en el navegador. No se conecta a ninguna base real.

**Abrir la app:** https://shiforobles.github.io/cardiotrack-consultorio/ (se actualiza sola con cada cambio en `main`).

```
npm install
npm run dev        # http://127.0.0.1:5173
npm test
npm run test:dia   # recorre el día completo con las cuatro cuentas
```

Cuentas de prueba: `aquiroga`, `msosa` (con Dirección), `prios` (técnica) y `lacosta` (secretaría). La contraseña no se controla todavía.

- Qué hace cada pantalla, qué está probado y qué falta: [docs/DIA-COMPLETO.md](docs/DIA-COMPLETO.md)
- Código: `src/consultorio/` (`data.ts` reglas y datos, `ConsultorioApp.tsx` pantallas, `consultorio.css` aspecto, `pdf.ts` PDF del informe).

## Reglas de trabajo

- `main` es la base estable. Cada cambio va en una rama propia y se integra con el OK de Lucas.
- Sin datos reales de pacientes, sin receta electrónica y sin «Copiar para IA» con datos clínicos en esta etapa.
- El avance y lo pendiente quedan en `docs/` para que cualquiera pueda retomar.
