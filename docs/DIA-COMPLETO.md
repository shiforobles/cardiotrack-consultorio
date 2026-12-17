# CardioTrack consultorio: un día completo, igual a la propuesta

Nació en la rama `claude/consultorio-dia-completo` de `shiforobles/cardiotrack` (commit 7025178) y desde el 17/12/2026 sigue en este repositorio aparte. La CardioTrack original con Supabase queda intacta en su propio repositorio. Datos inventados, guardados solo en el navegador (`cardiotrack:consultorio:dia:v2`).

Esta versión rehace las pantallas para que coincidan con la propuesta de rediseño aprobada (página privada «CardioTrack para un consultorio chico»): mismo ingreso con modo del día, mismas personas y casos, mismo aspecto (Inter Tight e Inter, colores y modo oscuro) y la ficha con el resumen fijo a la izquierda y la historia a la derecha.

## Cómo probar

```
npm install
npm run dev        # abre la app en http://127.0.0.1:5173
npm test           # pruebas de lógica
npm run test:dia   # compila y recorre el día completo con las cuatro cuentas
```

Cuentas inventadas, las mismas de la propuesta. La contraseña no se controla en la prueba.

| Usuario | Persona | Modos |
|---|---|---|
| aquiroga | Dra. Ana Quiroga, médica | Consultorio, Ecografista |
| msosa | Dr. Martín Sosa, médico con Dirección | Consultorio, Ecografista |
| prios | Paula Ríos, técnica | Técnica |
| lacosta | Laura Acosta, secretaría | Secretaría |

Se pueden abrir en pestañas distintas: cada pestaña tiene su sesión y los cambios se ven en las otras.

## Pantallas (como en la propuesta)

- Ingreso: usuario, contraseña y los cuatro modos; solo se habilitan los que tiene la cuenta. El modo ordena la pantalla; lo que cada uno ve lo decide su rol.
- Consultorio: «Mis turnos (de CardioAgenda)» y «Bandeja de informes» con crítico sin leer, borradores, para firmar y estudios sin resultado.
- Ecografista: estudios del día; al tocar uno se abre con el paciente y las prácticas ya elegidas, una pestaña por práctica.
- Técnica: estudios del día, registro de colocación y sus informes sin firmar.
- Secretaría: llegadas, turnos que pidieron los médicos (incluido el control escrito en la evolución) e informes firmados para entregar.
- Ficha: banner con alertas, «Preparado para hoy», resumen fijo (factores de riesgo, antecedentes, otras enfermedades, medicación) e historia con filtros y menú ⋯.
- Evolución: hoja con plantilla, Tab entre ***, frases cortas, «Traer antecedentes y medicación» marcado [revisar] y panel de consulta plegable.
- Informe: estados, tabla de medidas con el previo del mismo método, hallazgo crítico, vista previa obligatoria antes de firmar y PDF.

## Verificado

- 14 pruebas de lógica, todas pasan.
- Recorrido del día en jsdom con las cuatro cuentas: 42 controles, los 9 pasos en verde, sin errores de consola.
- Compilación y lint OK; no usa Supabase ni ningún servicio externo.
- No se corrieron pruebas de navegador real: este entorno no tiene Chromium.

## Pendiente

- Ingreso real por usuario y contraseña y permisos en la base (hoy el ingreso está simulado).
- Abrir la ficha desde el turno de CardioAgenda: corresponde a la unión entre las dos apps.
- Sin receta electrónica ni «Copiar para IA» con datos clínicos en esta etapa.
