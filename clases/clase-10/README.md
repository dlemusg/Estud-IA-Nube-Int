# Clase 10 · Guía del estudiante y ejercicios

Del commit a producción: entrega continua, GitOps y cierre del curso · Nube Intermedio · Semana 5. Hoy aprendes cómo llega un cambio a producción **sin que nadie corra comandos contra el clúster**: un pipeline decide qué se promueve y quién lo aprueba, y Argo CD, dentro de Kubernetes, deja cada entorno igual a lo que dice Git. Al final cerramos el curso: miras el recorrido completo y escoges cómo seguir.

Todo corre en tu computador con **minikube** (el mismo de la Clase 6) y en **GitHub**. No necesitas cuenta de nube.

## Antes de empezar

### El problema de hoy

Llevas nueve clases construyendo. Ya sabes empaquetar (Clase 3), validar cada cambio (Clase 4), describir la infraestructura (Clase 5), actualizar y volver atrás en Kubernetes (Clase 6), exponer (Clase 7), observar (Clase 8) y dejar todo reproducible (Clase 9). Pero piensa cómo llegó la última versión a tu clúster en la Clase 6:

- La pusiste **tú**, desde **tu** terminal, con `kubectl set image`. ¿Dónde quedó escrito quién lo hizo y por qué?
- ¿Alguien revisó antes de que llegara a «producción»? ¿Con qué información?
- Si mañana alguien cambia el clúster a mano para «arreglar algo rápido», ¿cómo te enteras? ¿Qué pasa con ese arreglo en el siguiente despliegue?

Hoy respondemos tres preguntas:

1. **¿Qué es la verdad: el clúster o el repositorio?** Con **GitOps**, el repositorio. Argo CD hace que el clúster se le parezca, todo el tiempo.
2. **¿Cómo pasa una versión de desarrollo a producción?** Con una **promoción**: la misma versión, primero en desarrollo y después, **con aprobación**, en producción.
3. **¿Cómo se vuelve atrás?** Con un **commit**: `git revert`.

### La idea central: push contra pull

![¿Quién cambia el clúster?](img/push-pull.png)

En las Clases 4 y 6, quien cambiaba el clúster era un pipeline o una persona **empujando** (*push*) los cambios. Hoy lo cambia un programa que vive **dentro** del clúster y **jala** (*pull*) lo que dice Git. El pipeline ya no necesita la llave del clúster: solo escribe en Git.

### Te llevas

- Tu **repositorio de entrega** en GitHub, con dos entornos (desarrollo y producción) y un workflow que promueve versiones con **aprobación para producción**.
- **Argo CD** funcionando en tu minikube y sincronizando tu repositorio.
- La experiencia de **rechazar** una versión que Argo CD llamaba *Healthy* pero no dejaba radicar, y de **volver atrás con un commit**.
- La lección de la configuración que no se promovió, y la de un cambio a mano que **desaparece en segundos**.
- Tu **mapa del curso**: lo que puedes hacer hoy, una decisión que cambió por una prueba y tu prioridad para seguir.

**Cómo vamos a trabajar.** Primero lo hace el profesor, luego lo haces con él y después solo o en pareja. Hay **dos pistas**: la **A** (con minikube y Argo CD) y la **B** (solo GitHub y salidas guardadas, para quien no tiene memoria suficiente o no pudo instalar). Las dos llegan a la Mesa del arquitecto y al cierre. Si algo falla, copia en el chat el comando que escribiste y la primera línea que dice `Error` o `✘`.

### Alistamiento (antes de la clase)

Hazlo en casa: Argo CD descarga cerca de 250 MB y construir las imágenes tarda unos minutos. En clase no hay tiempo de esperar.

- [ ] Tienes la carpeta del curso actualizada: en `estudia-nube`, `git pull`. Debe aparecer `clases/clase-10`.
- [ ] Docker Desktop está abierto y minikube encendido **con 4 GB de memoria**:

```bash
minikube start --driver=docker --memory=4096
```

  Si tu minikube de la Clase 6 se creó con menos memoria, `minikube start` te lo dirá o seguirá con la anterior. Para cambiarla hay que borrarlo y crearlo de nuevo: `minikube delete` y el comando de arriba (después vuelve a construir las imágenes).

- [ ] Tienes las cuatro versiones de Villa Nube dentro de minikube (desde `clases/clase-10`):

```bash
bash scripts/construir-imagenes.sh
```

  Si ya las construiste en la Clase 6, el script lo detecta y no hace nada.

- [ ] Instalaste Argo CD (desde `clases/clase-10`, tarda de 2 a 5 minutos):

```bash
bash argocd/instalar-argocd.sh
```

- [ ] `bash scripts/verificar-instalacion.sh` (desde `clases/clase-10`) termina con `Todo listo para la Clase 10.`

```text
$ bash scripts/verificar-instalacion.sh
1 · Docker
  ✔ Docker responde (29.4.2)
2 · minikube y kubectl
  ✔ minikube instalado (v1.39.0)
  ✔ kubectl instalado
3 · Git y GitHub
  ✔ git instalado (2.56.1)
  ✔ git sabe tu nombre: Estudiante
4 · El clúster
  ✔ minikube está encendido
  ✔ El nodo responde y está Ready
5 · Memoria del clúster (Argo CD necesita espacio)
  ✔ minikube tiene 15983 MB
6 · Las imágenes de Villa Nube en minikube
  ✔ Hay 4 versiones de villa-nube
7 · Argo CD
  · Argo CD aún no está instalado (puedes adelantarlo en casa: bash argocd/instalar-argocd.sh)

Resultado: 9 bien, 0 por resolver
Todo listo para la Clase 10.
```

- [ ] Sabes entrar a tu cuenta de GitHub en el navegador y `git push` te funciona desde tu terminal (lo usaste en la Clase 4).
- [ ] Leíste **«GitOps en 10 minutos»** (justo abajo) y respondiste sus cuatro preguntas.
- [ ] Opcional: Platzi M1 · CI/CD y DevOps en la nube (la parte de entornos y aprobaciones).

**Mi computador no da (menos de 8 GB de memoria) o no pude instalar.** Tienes dos caminos:

- **Codespaces** (la guía está en `docs/guia-codespaces.md`): crea uno nuevo desde tu fork del curso, como dice la guía. Trae Docker, minikube y kubectl. Dentro, `minikube start --memory=4096` y sigue el alistamiento.
- **Pista B**: haces la parte de GitHub (ejercicio 3) de verdad, y la parte de Argo CD con las **salidas guardadas** en `ejercicios/salidas/`: son lo que mostró la terminal en un ensayo real de toda la clase. Cada ejercicio te dice cuál leer. Escribe en tu evidencia «analizado con salidas guardadas»: es válido.

### GitOps en 10 minutos (léelo antes de la clase)

Si nunca has oído de GitOps, esta sección es para ti. Son seis ideas. Al final hay cuatro preguntas. Si quieres más ejemplos y cómo se hace en AWS, Azure y Google Cloud, lee la guía temática `docs/guia-entrega-continua.md`.

**1 · Un entorno es una copia del sistema con un propósito**

**Desarrollo** es donde se prueba primero y se puede romper. **Producción** es lo que usa la ciudadanía. Hoy cada uno es un *namespace* de Kubernetes: `desarrollo` y `produccion`, en el mismo minikube. Cada uno con su API y su base de datos.

**2 · Promover es llevar LA MISMA versión al siguiente entorno**

No se construye otra imagen para producción: la `villa-nube:1.2.0` que se probó en desarrollo es la que llega a producción. En tu repositorio de entrega, promover es cambiar **una línea**:

```yaml
images:
  - name: villa-nube
    newTag: "1.2.0"      # ← la versión de este entorno
```

**3 · Una aprobación vale lo que vale la información de quien aprueba**

GitHub puede detener un workflow antes de producción hasta que una persona apruebe (*Environments* con *Required reviewers*). Pero si quien aprueba solo mira que «salió verde», no decidió nada. Antes de aprobar hay que mirar **las pruebas de la operación del usuario** en desarrollo.

**4 · GitOps: Git es la única verdad, y alguien la hace cumplir**

Un programa dentro del clúster (**Argo CD**) lee tu repositorio cada 30 segundos y deja el clúster **igual** a lo que dice. Si Git cambia, aplica el cambio. Si alguien cambia el clúster a mano, lo **devuelve** a lo que dice Git (*self-heal*).

**5 · Argo CD responde dos preguntas distintas**

- **Sincronía**: ¿el clúster es igual a Git? `Synced` o `OutOfSync`.
- **Salud**: ¿lo que corre quedó listo? `Healthy`, `Progressing` o `Degraded`.

*Healthy* quiere decir que los pods pasaron sus sondas, **no** que el usuario pueda hacer su trámite. Eso lo dicen tus pruebas de aceptación (las P1 a P4 de la Clase 3).

**6 · Volver atrás es otro commit**

Con GitOps no se vuelve atrás con `kubectl rollout undo`: Argo CD vería que el clúster ya no es igual a Git y volvería a poner la versión nueva. Se vuelve atrás **en Git**: `git revert` crea un commit que deshace la promoción, y Argo CD lo aplica. Así el historial cuenta todo: qué se promovió, qué se revirtió, quién y por qué.

**Comprueba que entendiste** (las respuestas están al final de la guía)

1. En desarrollo corre la `1.2.0` y en producción la `1.0.0`. ¿Cuántas imágenes de Villa Nube se construyeron para llegar ahí?
2. Argo CD dice `Synced` y `Healthy` para desarrollo. ¿Ya puedes aprobar producción? ¿Qué te falta?
3. Laura cambia la versión de producción con `kubectl set image`. ¿Qué hace Argo CD y en cuánto tiempo, más o menos?
4. ¿Por qué el pipeline de hoy no necesita la llave (credenciales) del clúster?

### Las 9 palabras de hoy

| Palabra | Qué significa | En el laboratorio de hoy |
| --- | --- | --- |
| Entorno | Una copia del sistema con un propósito | Los namespaces `desarrollo` y `produccion` |
| Promover | Llevar la misma versión al siguiente entorno | `bash scripts/promover.sh produccion 1.1.0` |
| Repositorio de entrega | El repositorio que dice qué versión corre en cada entorno (no tiene código de la app) | Tu `villa-nube-entrega` |
| Aprobación | Una persona autoriza que el workflow siga | *Environment* `produccion` con *Required reviewers* |
| GitOps | Operar con Git como única verdad; un agente hace que el clúster se le parezca | Argo CD mirando tu repositorio |
| Sincronía | ¿El clúster es igual a Git? | `Synced` / `OutOfSync` |
| Salud | ¿Lo que corre quedó listo? | `Healthy` / `Progressing` / `Degraded` |
| *Self-heal* | Argo CD deshace los cambios hechos a mano | `kubectl scale … --replicas=5` vuelve a 2 |
| `git revert` | Un commit que deshace otro, sin borrar la historia | Volver de la `1.2.0` a la `1.0.0` |

### Los comandos de hoy

Todos se escriben desde `clases/clase-10` de la carpeta del curso, salvo los de `git` y `promover.sh`, que van en **tu repositorio de entrega** (`villa-nube-entrega`).

| Comando | Qué hace | ¿Cambia algo? |
| --- | --- | --- |
| `bash argocd/instalar-argocd.sh` | Instala Argo CD en minikube | **Sí** (clúster) |
| `bash scripts/crear-mi-repo.sh` | Copia la plantilla a `villa-nube-entrega` y hace el primer commit | Crea la carpeta |
| `bash scripts/conectar-repo.sh URL` | Crea las dos aplicaciones de Argo CD que miran tu repositorio | **Sí** (clúster) |
| `bash scripts/estado.sh` | Sincronía, salud, commit, versión y pods de cada entorno | No |
| `bash scripts/esperar.sh desarrollo` | Muestra a Argo CD trabajando hasta que el entorno quede quieto | No |
| `bash scripts/probar-entorno.sh desarrollo` | Las pruebas P1 a P4 de Villa Nube contra ese entorno | Crea solicitudes de prueba |
| `bash scripts/abrir-argocd.sh` | Abre la página de Argo CD en `http://localhost:8080` | No |
| `bash scripts/sincronizar-ya.sh` | Pide a Argo CD que revise Git ahora (botón *Refresh*) | No |
| `bash scripts/promover.sh ENTORNO VERSIÓN` | (en tu repositorio) Cambia la versión de un entorno en el archivo | **Sí** (archivo) |
| `git revert --no-edit COMMIT` | (en tu repositorio) Crea un commit que deshace otro | **Sí** (Git) |
| `kubectl get applications -n argocd` | Las aplicaciones de Argo CD y su estado | No |

### El laboratorio

Está en `clases/clase-10` del repositorio del curso, github.com/dlemusg/Estud-IA-Nube-Int. Es un caso inventado: no uses datos personales reales.

| Carpeta | Qué tiene |
| --- | --- |
| `plantilla-entrega/` | Lo que se convierte en **tu** repositorio: `base/`, `entornos/desarrollo`, `entornos/produccion`, `scripts/promover.sh` y los workflows `validar.yml` y `promover.yml` |
| `argocd/` | El instalador de Argo CD y la plantilla de las dos aplicaciones |
| `scripts/` | Crear tu repositorio, conectar, estado, esperar, probar, abrir la página, sincronizar, verificar y el ensayo completo |
| `ejercicios/` | El cambio del viernes, la Mesa del arquitecto (herramientas, quién aprueba, el agente de IA) y las **salidas guardadas** |
| `plantillas/` | Tu mapa del curso (el cierre) |
| `ejemplos/` | Un registro de promociones y un mapa del curso resueltos |
| `adr/` | El ejemplo `ADR-005` de Villa Nube: cómo llega un cambio a producción |

**Las versiones son las de la Clase 6.** Las vas a promover de un entorno a otro:

| Versión | Qué pasa | Lo que verás hoy |
| --- | --- | --- |
| `1.0.0` | Funciona | El punto de partida en los dos entornos |
| `1.1.0` | Necesita la variable `CANAL_ATENCION`; sin ella **no queda lista** | *Degraded*, y la lección de la configuración que no se promovió |
| `1.2.0` | Pasa las sondas, pero **radicar falla** | *Healthy* en Argo CD… y la P3 en rojo: la que **no** se aprueba |
| `2.0.0` | Cambia el esquema de la base de datos | Reto: lo que `git revert` no devuelve |

## Ejercicio 1 · El cambio del viernes

*Solo y en parejas · apertura · 10 minutos.*

**Qué vas a aprender:** a notar que «arreglarlo a mano» y «dejarlo escrito» son dos cosas distintas, y que tarde o temprano una borra a la otra.

Abre `ejercicios/el-cambio-del-viernes.md`. Laura arregla producción un viernes con `kubectl set env`. El lunes, Andrés publica una versión con el pipeline de siempre y el error vuelve.

**Paso 1 · Solo (2 minutos).** ¿Por qué volvió el error? ¿Laura hizo bien en arreglarlo el viernes? ______________________

**Paso 2 · Votación en el chat.** **A**: la verdad es el clúster. **B**: la verdad es el repositorio.

**Paso 3 · En parejas (5 minutos).** Si la respuesta es B, ¿qué tendría que pasar con el arreglo de Laura para que no se pierda? Escriban dos cosas concretas. Y: si un programa dentro del clúster vigilara todo el tiempo que el clúster sea igual a Git, ¿el arreglo de Laura habría durado hasta el lunes? ______________________

**Para entender.** El pipeline del lunes no «rompió» nada: aplicó lo que decía el repositorio, que nunca supo del arreglo. El problema fue que el clúster y el repositorio decían cosas distintas y nadie se enteró. Hoy vas a ver las dos soluciones: que todo cambio pase por Git (la promoción con aprobación) y que alguien vigile que el clúster no se aleje de Git (Argo CD). Y vas a ver qué le pasa al «arreglo de Laura» con Argo CD: no dura ni un minuto.

## Ejercicio 2 · Sigue conmigo: tu repositorio y Argo CD

*Individual, siguiendo al profesor · 35 minutos (microtaller y primera parte de la práctica guiada).*

**Qué vas a aprender:** a crear un repositorio de entrega, conectarlo con Argo CD y leer lo que Argo CD te dice de cada entorno.

> **Pista B (sin minikube):** haz los pasos 1 a 3 de verdad (crear el repositorio y subirlo a GitHub). Los pasos 4 a 7 léelos en `ejercicios/salidas/01-instalar-argocd.txt` y `03-primer-sync.txt`.

**Paso 1 · Mira la plantilla (3 minutos).**

En la carpeta del curso, abre `clases/clase-10/plantilla-entrega/`. Recorre con el profesor:

```
base/                    ← lo que es IGUAL en los dos entornos (la API y la base de datos de la Clase 6)
entornos/
  desarrollo/            ← 1 copia, entra sin aprobación
    kustomization.yaml   ← newTag: la versión de este entorno
    configuracion.yaml   ← variables propias del entorno
  produccion/            ← 2 copias, entra con aprobación
scripts/promover.sh      ← cambia newTag de un entorno (una línea)
.github/workflows/       ← validar.yml y promover.yml
```

Abre `entornos/produccion/kustomization.yaml`. Sin los comentarios se ve así:

```text
$ cat entornos/produccion/kustomization.yaml | grep -v '^#'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

namespace: produccion

resources:
  - ../../base

images:
  - name: villa-nube
    newTag: "1.0.0"

replicas:
  - name: villa-nube
    count: 2

patches:
  - path: configuracion.yaml
```

Se lee de arriba abajo: «en el namespace `produccion`, toma la `base`, usa la versión `1.0.0` de `villa-nube`, con 2 copias, y aplícale `configuracion.yaml`». Esta herramienta se llama **kustomize** y viene dentro de `kubectl`. Para ver el resultado final, sin clúster:

```bash
kubectl kustomize plantilla-entrega/entornos/produccion
```

**Paso 2 · Crea tu repositorio de entrega (5 minutos).**

*2.1 · En GitHub.* Entra a github.com → botón **New** (o **+** → *New repository*):

- **Repository name:** `villa-nube-entrega`
- **Public** (Argo CD lo leerá sin clave, y la aprobación de GitHub es gratis en repositorios públicos)
- **No** marques *Add a README*, *.gitignore* ni *license*: tiene que quedar **vacío**.
- **Create repository**. Copia la dirección `https://github.com/TU-USUARIO/villa-nube-entrega`.

*2.2 · En tu terminal,* desde `clases/clase-10` (cambia `TU-USUARIO`):

```bash
bash scripts/crear-mi-repo.sh ../../../villa-nube-entrega https://github.com/TU-USUARIO/villa-nube-entrega
```

Copia la plantilla en una carpeta nueva **al lado** de la carpeta del curso (no dentro), hace el primer commit y lo sube.

Debes ver (además de las líneas de `git push`):

```text
✔ Repositorio creado en: /c/Users/tu-usuario/villa-nube-entrega
a1b2c3d Villa Nube: desarrollo y produccion en 1.0.0
...
✔ Subido a https://github.com/TU-USUARIO/villa-nube-entrega
```

- **Si `git push` pide usuario y clave:** usa tu usuario de GitHub y, como clave, un *token*; o mejor, deja que se abra el navegador para autorizar (Git Credential Manager). Es lo mismo de la Clase 4.
- **Si dice `refusing to allow a Personal Access Token to create or update workflow ... without workflow scope`:** tu token no puede subir workflows. Crea uno nuevo con el permiso **workflow** marcado, o autoriza con el navegador.
- **Si estás en Codespaces y dice `Permission denied` o `403`:** el codespace solo puede escribir en el repositorio del curso. Escribe `unset GITHUB_TOKEN && gh auth login` (escoge GitHub.com, HTTPS, *Login with a web browser*), luego `gh auth setup-git` y repite el `git push` desde la carpeta `villa-nube-entrega`.

*2.3 · Comprueba.* Abre tu repositorio en GitHub: debes ver `base`, `entornos`, `scripts`, `docs` y `.github`. En la pestaña **Actions** aparece el workflow **Validar entornos** corriendo por primera vez. Debe terminar en verde.

**Paso 3 · Mira cómo valida (2 minutos).** Abre la ejecución de **Validar entornos** → job **Armar y revisar los entornos** → el paso **Qué versión queda en cada entorno**. En el resumen de la ejecución (*Summary*) aparece una tabla: `desarrollo → 1.0.0`, `produccion → 1.0.0`. Es la integración continua de la Clase 4, pero para la configuración: si un entorno no se puede armar, Argo CD tampoco podría aplicarlo.

**Paso 4 · Instala Argo CD** (si no lo hiciste en casa; desde `clases/clase-10`):

```bash
bash argocd/instalar-argocd.sh
```

```text
$ bash argocd/instalar-argocd.sh
1 · Instalando Argo CD v3.6.7
  ✔ manifiestos aplicados
2 · Ajustes de laboratorio
  ✔ revisar Git cada 30 s · página sin HTTPS · piezas sin usar apagadas
3 · Esperando a que Argo CD quede listo (hasta 5 minutos)
  ✔ Argo CD listo

NAME                                  READY   STATUS    RESTARTS   AGE
argocd-application-controller-0       1/1     Running   0          25s
argocd-redis-858d85dc4f-g8ngw         1/1     Running   0          46s
argocd-repo-server-8495855dd6-j54ss   1/1     Running   0          45s
argocd-server-f45d57998-vn6sq         1/1     Running   0          45s

Siguiente paso: conecta tu repositorio →  bash scripts/conectar-repo.sh https://github.com/TU-USUARIO/villa-nube-entrega
```

Fíjate en el primer punto: **versión fija**. Es la lección de la Clase 9: lo que no tiene versión no se puede reproducir.

**Paso 5 · Conecta Argo CD con tu repositorio** (cambia `TU-USUARIO`):

```bash
bash scripts/conectar-repo.sh https://github.com/TU-USUARIO/villa-nube-entrega
```

```text
$ bash scripts/conectar-repo.sh https://github.com/TU-USUARIO/villa-nube-entrega
application.argoproj.io/villa-nube-desarrollo created
application.argoproj.io/villa-nube-produccion created

✔ Argo CD ahora mira https://github.com/dlemusg/Estud-IA-Nube-Int (rama ensayo/clase-10-49683212511).
  En unos segundos:  bash scripts/estado.sh
```

Creó dos **aplicaciones** de Argo CD. Ábrelas en `argocd/aplicaciones.yaml.plantilla`: cada una dice **qué mirar** (tu repositorio, rama `main`, carpeta `entornos/desarrollo` o `entornos/produccion`), **dónde aplicarlo** (el namespace) y **cómo** (`automated`: sin que nadie corra `kubectl`; `selfHeal`: deshace los cambios a mano; `prune`: borra lo que borres de Git).

- **Si dice `No pude leer ... sin clave`:** el repositorio es privado, la dirección está mal escrita o no hiciste `git push`. En GitHub: *Settings* → al final, *Change visibility* → *Public*.

**Paso 6 · Mira a Argo CD trabajar.**

```bash
bash scripts/esperar.sh desarrollo
```

Muestra una línea cada vez que algo cambia. Debes ver algo así:

```text
$ bash scripts/esperar.sh desarrollo Healthy a54e5bc
     0s  (Argo CD todavía no revisa esta aplicación)
     3s  Synced · Progressing · commit a54e5bc · pods listos 0/1
    12s  Synced · Progressing · commit a54e5bc · pods listos 1/1
    18s  Synced · Healthy · commit a54e5bc · pods listos 1/1
  ✔ desarrollo quedó Synced y Healthy (commit a54e5bc) en 18 s
```

Nadie corrió `kubectl apply`. Argo CD leyó tu repositorio y creó todo: el namespace, la base de datos, la API. Ahora los dos entornos:

```bash
bash scripts/estado.sh
```

```text
$ bash scripts/estado.sh
ENTORNO      SINCRONÍA   SALUD        COMMIT    VERSIÓN   PODS
desarrollo   Synced      Healthy      a54e5bc   1.0.0     1/1
produccion   Synced      Healthy      a54e5bc   1.0.0     2/2
```

![Lo que te dice Argo CD](img/estados-argocd.png)

| Columna | Qué te dice |
|---|---|
| `SINCRONÍA` | `Synced`: el clúster es igual a Git |
| `SALUD` | `Healthy`: los pods pasaron sus sondas |
| `COMMIT` | El commit de tu repositorio que Argo CD comparó la última vez. Compáralo con `git log --oneline -1` |
| `VERSIÓN` | La versión que pide el Deployment de ese entorno |
| `PODS` | Pods listos / pods que pide el entorno (1 en desarrollo, 2 en producción) |

Y lo mismo, con los pods de verdad:

```bash
kubectl get pods -n produccion
```

```text
$ kubectl get pods -n produccion
NAME                             READY   STATUS    RESTARTS   AGE
villa-nube-59dd8dd858-ggmcx      1/1     Running   0          22s
villa-nube-59dd8dd858-stjck      1/1     Running   0          22s
villa-nube-db-7cd866b694-4dfgx   1/1     Running   0          22s
```

**Paso 7 · Abre la página de Argo CD.** En **otra terminal** (déjala abierta):

```bash
bash scripts/abrir-argocd.sh
```

Te muestra la dirección (`http://localhost:8080`), el usuario (`admin`) y una clave. Entra con el navegador. Verás dos tarjetas: `villa-nube-desarrollo` y `villa-nube-produccion`, cada una con su estado. Haz clic en `villa-nube-produccion`: el árbol muestra cada objeto (Service, Deployment, ReplicaSet, pods, Secret, PVC) con un corazón verde (*Healthy*) y un check (*Synced*).

- **En Codespaces:** pestaña **PORTS** → puerto **8080** → el globo (*Open in Browser*).
- **Si la página no carga:** la terminal con `abrir-argocd.sh` se cerró o dio error. Vuelve a correrlo.

**Paso 8 · ¿Funciona para la ciudadanía?** Las pruebas de la Clase 3, contra producción:

```bash
bash scripts/probar-entorno.sh produccion
```

```text
$ bash scripts/probar-entorno.sh produccion
Entorno: produccion
Verificando http://127.0.0.1:8092
P1 · El servicio está vivo e informa su versión
  ✔ /salud → 200 {"estado":"ok","pod":"villa-nube-59dd8dd858-stjck","version":"1.0.0"}
P2 · El servicio está listo: su base de datos responde
  ✔ /listo → 200 {"base_de_datos":"postgresql","estado":"listo","version":"1.0.0"}
P3 · Un ciudadano radica una solicitud y puede consultarla
  ✔ POST /solicitudes → 201 (id ad5199ad-82ea-4272-956b-c34236f80489)
  ✔ GET /solicitudes/ad5199ad-82ea-4272-956b-c34236f80489 → 200
P4 · La regla del negocio se cumple: un documento vencido se rechaza
  ✔ documento vencido → 422

Resultado: 5 pasaron, 0 fallaron
```

**Para entender.** Desde ahora, **tu repositorio manda**. Si quieres cambiar algo en el clúster, cambias el repositorio. Por eso hoy no vas a escribir `kubectl apply`, `kubectl set image` ni `kubectl rollout undo` contra Villa Nube (salvo en el ejercicio 5, para ver qué pasa cuando alguien lo hace).

## Ejercicio 3 · La puerta de producción: promover la 1.2.0

*Individual · 25 minutos (práctica guiada).*

**Qué vas a aprender:** a promover una versión con un workflow, a ver cómo producción **espera** una aprobación y a decidir con evidencia, no con el color del pipeline.

![Cómo llega una versión a producción](img/promocion.png)

> **Pista B:** este ejercicio lo haces completo en GitHub. La parte de Argo CD (pasos 4 y 5) la lees en `ejercicios/salidas/04-promover-1-2-0.txt`.

**Paso 1 · Pon la puerta: el environment `produccion` (5 minutos).**

En tu repositorio de entrega, en GitHub:

1. **Settings** → en el menú de la izquierda, **Environments** → **New environment**.
2. **Name:** `produccion` (así, sin tilde, igual que en el workflow) → **Configure environment**.
3. Marca **Required reviewers** y escribe **tu** usuario de GitHub. (En un equipo real serían otras personas; hoy eres tú.)
4. **No** marques *Prevent self-review* (si lo marcas, no podrás aprobarte a ti mismo).
5. **Save protection rules**.

No necesitas crear `desarrollo`: GitHub lo crea solo la primera vez que el workflow lo usa, sin reglas.

**Paso 2 · Lee el workflow antes de correrlo (5 minutos).** Abre `.github/workflows/promover.yml` en tu repositorio. Tiene tres jobs. Para cada uno, completa:

| Job | ¿Qué hace? | ¿Tiene `environment`? | ¿Toca el clúster? |
|---|---|---|---|
| `validar` | | | |
| `desarrollo` | | | |
| `produccion` | | | |

La respuesta de la última columna es la idea central de hoy: **ninguno toca el clúster**. Solo hacen commits. Busca también la línea `concurrency:` y su comentario: ¿por qué dos promociones no pueden correr al tiempo?

**Paso 3 · Promueve la 1.2.0 (3 minutos).**

1. Pestaña **Actions** → a la izquierda, **Promover versión** → botón **Run workflow**.
2. **Versión de Villa Nube que quieres promover:** `1.2.0`.
3. **¿Por qué?:** `Mejora en la validación de fechas` (o lo que quieras: queda en el commit).
4. **Run workflow**.

Abre la ejecución. En unos 30 segundos verás:

- **Validar los entornos** ✔
- **Promover a desarrollo** ✔
- **Promover a produccion** ⏸ en amarillo, con el mensaje **Waiting** y un botón **Review deployments**.

**No apruebes todavía.** El workflow te está preguntando: ¿estás seguro?

**Paso 4 · Mientras tanto, Argo CD aplica desarrollo.** En tu terminal, desde `clases/clase-10`:

```bash
bash scripts/esperar.sh desarrollo
```

```text
$ bash scripts/esperar.sh desarrollo Healthy 27018de
     0s  Synced · Healthy · commit a54e5bc · pods listos 1/1
     6s  Synced · Progressing · commit 27018de · pods listos 1/1
     9s  Synced · Progressing · commit 27018de · pods listos 2/1
    12s  Synced · Healthy · commit 27018de · pods listos 1/1
  ✔ desarrollo quedó Synced y Healthy (commit 27018de) en 12 s
```

Lee la secuencia: el **commit** cambia (Argo CD vio el commit nuevo del workflow) → `Progressing` (aplicó; hay un pod de más mientras cambia: `2/1`) → `Healthy`. A veces alcanzas a ver un momento `OutOfSync`: Git ya cambió y el clúster todavía no. Tardó lo que tardó Argo CD en revisar Git (hasta 30 s) más el arranque del pod.

- **Si no cambia nada después de un minuto:** confirma en GitHub que el job **Promover a desarrollo** hizo un commit (en tu repositorio, *commits*: `Promover villa-nube 1.2.0 a desarrollo`). Si está, corre `bash scripts/sincronizar-ya.sh`.

```bash
bash scripts/estado.sh
```

```text
$ bash scripts/estado.sh
ENTORNO      SINCRONÍA   SALUD        COMMIT    VERSIÓN   PODS
desarrollo   Synced      Healthy      27018de   1.2.0     1/1
produccion   Synced      Healthy      27018de   1.0.0     2/2
```

Desarrollo en `1.2.0`, `Synced` y `Healthy`. Producción sigue en `1.0.0`. ¿Apruebas?

**Paso 5 · Antes de aprobar, prueba (5 minutos).**

```bash
bash scripts/probar-entorno.sh desarrollo
```

```text
$ bash scripts/probar-entorno.sh desarrollo
Entorno: desarrollo
Verificando http://127.0.0.1:8091
P1 · El servicio está vivo e informa su versión
  ✔ /salud → 200 {"estado":"ok","pod":"villa-nube-764bf8cf88-jk5b7","version":"1.2.0"}
P2 · El servicio está listo: su base de datos responde
  ✔ /listo → 200 {"base_de_datos":"postgresql","estado":"listo","version":"1.2.0"}
P3 · Un ciudadano radica una solicitud y puede consultarla
  ✘ POST /solicitudes → 500 <!doctype html>
<html lang=en>
<title>500 Internal Server Error</title>
<h1>Internal Server Error</h1>
<p>The server encountered an internal error and was unable to complete your request. Either the server is overloaded or there is an error in the application.</p>
P4 · La regla del negocio se cumple: un documento vencido se rechaza
  ✘ documento vencido → 500 (se esperaba 422)

Resultado: 2 pasaron, 2 fallaron
(código de salida 1)
```

P1 y P2 pasan (por eso Argo CD dice *Healthy*: las sondas preguntan a `/salud` y `/listo`). Pero **P3 falla**: ningún ciudadano puede radicar. Es el error que las sondas no ven, como en la Clase 6.

**Paso 6 · Decide (2 minutos).** En la ejecución del workflow → **Review deployments** → marca `produccion` → en el comentario escribe por qué → **Reject**.

El job **Promover a produccion** queda cancelado. Producción **nunca vio** la 1.2.0: no hubo que revertir nada allí. Compruébalo:

```bash
bash scripts/probar-entorno.sh produccion
```

Debe terminar en `Resultado: 5 pasaron, 0 fallaron`, con `"version":"1.0.0"`.

**Paso 7 · Anota en tu registro.** En tu repositorio de entrega, abre `docs/registro-de-promociones.md` y llena la fila 2: qué dijo Argo CD, qué dijeron las pruebas y tu decisión. (Lo subirás al final del ejercicio 4.)

**Para entender.** La aprobación no sirvió por existir: sirvió porque **antes de aprobar miraste la prueba correcta**. Si hubieras aprobado porque el pipeline estaba en verde y Argo CD decía *Healthy*, la 1.2.0 habría llegado a la ciudadanía. Una puerta sin criterio es teatro.

**Piensa como arquitecto.** Hoy la prueba la corriste tú, a mano. ¿Cómo harías para que las P1 a P4 corran solas contra desarrollo y su resultado aparezca **en la pantalla de aprobación**? ______________________

## Ejercicio 4 · Volver atrás y la configuración que faltaba

*Individual o en parejas · 40 minutos (práctica aplicada).*

**Qué vas a aprender:** a volver atrás con un commit, a reconocer *Degraded* y a no olvidar que la configuración también se promueve.

> **Pista B:** lee en orden `05-revertir-con-git.txt`, `06-version-1-1-0-degraded.txt`, `07-arreglo-en-git.txt` y `08-produccion-sin-configuracion.txt`, y responde las preguntas de cada parte.

### Parte A · Volver atrás con `git revert` (10 minutos)

Desarrollo quedó con la 1.2.0, que no deja radicar. Hay que volver a la 1.0.0. Con GitOps no se usa `kubectl rollout undo`: se deshace **el commit**.

**Paso 1.** En **tu repositorio de entrega** (no en la carpeta del curso). Primero trae el commit que hizo el workflow:

```bash
cd ../../../villa-nube-entrega      # desde clases/clase-10; o donde lo creaste
git pull
git log --oneline -3
```

Debes ver arriba el commit del workflow:

```text
27018de Promover villa-nube 1.2.0 a desarrollo
a54e5bc Villa Nube: desarrollo y produccion en 1.0.0
```

**Paso 2.** Deshazlo. Usa el código del commit de **tu** `git log` (el de `Promover villa-nube 1.2.0 a desarrollo`):

```bash
git revert --no-edit 27018de
git show --stat HEAD
git push
```

```text
$ git show --stat HEAD
e00a1d1 Revert "Promover villa-nube 1.2.0 a desarrollo"
This reverts commit 27018def345c451e24cf0ba11181e93849341529.


 entornos/desarrollo/kustomization.yaml | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```

`git revert` **no borra** el commit de la promoción: crea uno nuevo que lo deshace. El historial cuenta las dos cosas.

**Paso 3.** Vuelve a `clases/clase-10` de la carpeta del curso y mira:

```bash
bash scripts/esperar.sh desarrollo
bash scripts/probar-entorno.sh desarrollo
```

```text
$ bash scripts/esperar.sh desarrollo Healthy e00a1d1
     0s  Synced · Healthy · commit 27018de · pods listos 1/1
    45s  Synced · Progressing · commit e00a1d1 · pods listos 1/1
    51s  Synced · Progressing · commit e00a1d1 · pods listos 2/1
    54s  Synced · Healthy · commit e00a1d1 · pods listos 1/1
  ✔ desarrollo quedó Synced y Healthy (commit e00a1d1) en 54 s
```

Desarrollo vuelve a la 1.0.0 y las pruebas terminan en `5 pasaron, 0 fallaron`.

**Pregunta.** ¿Cuánto tardó Argo CD en aplicar tu revert? ¿De qué depende ese tiempo? ______________________

### Parte B · Predice antes de ver: la 1.1.0 (10 minutos)

Ahora vas a promover la 1.1.0. Esta vez **sin el workflow**: lo haces tú en tu repositorio, con el mismo script que usa el workflow. Así ves que la promoción no tiene magia: es una línea.

**Paso 1 · Predice.** Recuerda la Clase 6: la 1.1.0 necesita `CANAL_ATENCION`. ¿Qué dirá Argo CD? ¿*Healthy*, *Progressing* o *Degraded*? ¿Y en cuánto tiempo? ¿Desarrollo se queda sin servicio? Escribe tu predicción: ______________________

**Paso 2 · Promueve,** en tu repositorio de entrega:

```bash
bash scripts/promover.sh desarrollo 1.1.0
git diff
git commit -am "Promover villa-nube 1.1.0 a desarrollo"
git push
```

**Paso 3 · Mira,** desde `clases/clase-10` (tarda unos dos minutos: ten paciencia):

```bash
MAX=300 bash scripts/esperar.sh desarrollo Degraded
```

```text
$ MAX=300 bash scripts/esperar.sh desarrollo Degraded 56b6e9b
     0s  Synced · Healthy · commit e00a1d1 · pods listos 1/1
    42s  OutOfSync · Healthy · commit 56b6e9b · pods listos 1/1
    45s  Synced · Progressing · commit 56b6e9b · pods listos 1/1
   126s  Synced · Degraded · commit 56b6e9b · pods listos 1/1
  ✔ desarrollo quedó Synced y Degraded (commit 56b6e9b) en 126 s
```

```bash
kubectl get pods -n desarrollo
```

```text
$ kubectl get pods -n desarrollo
NAME                             READY   STATUS    RESTARTS   AGE
villa-nube-59dd8dd858-8srwr      1/1     Running   0          2m34s
villa-nube-b84bbbcc7-4n8fv       0/1     Running   0          94s
villa-nube-db-7cd866b694-2tndr   1/1     Running   0          4m5s
```

Dos pods de la API: el **nuevo** (`0/1`, vivo pero no listo) y el **viejo** (`1/1`, la 1.0.0, que sigue atendiendo). ¿Por qué no se apagó el viejo? Por `maxUnavailable: 0` en `base/villa-nube.yaml`: Kubernetes no apaga uno viejo hasta que uno nuevo esté listo. ¿Por qué *Degraded* y no *Progressing* para siempre? Por `progressDeadlineSeconds: 90`: pasados 90 s sin avanzar, el Deployment declara la actualización fallida y Argo CD lo muestra.

**Paso 4 · Investiga como en la Clase 6.** Usa el nombre del pod que está en `0/1`:

```bash
kubectl logs -n desarrollo NOMBRE-DEL-POD-NUEVO | grep ERROR
```

```text
$ kubectl logs -n desarrollo villa-nube-b84bbbcc7-4n8fv | grep ERROR | tail -2
2026-12-16 00:31:34,800 ERROR Falta la variable CANAL_ATENCION: no puedo atender
2026-12-16 00:31:39,801 ERROR Falta la variable CANAL_ATENCION: no puedo atender
```

**Pregunta.** Fíjate: `SINCRONÍA` dice `Synced` aunque la salud diga `Degraded`. ¿Cómo puede estar «igual a Git» y a la vez mal? ______________________

### Parte C · El arreglo también es un commit (10 minutos)

La tentación sería `kubectl set env deployment/villa-nube CANAL_ATENCION=...`. Ya sabes lo que pasaría (ejercicio 5 lo muestra). El arreglo va en Git.

**Paso 1.** En tu repositorio de entrega, abre `entornos/desarrollo/configuracion.yaml` y **quita el `#`** de las dos líneas de `CANAL_ATENCION`. Cuida la sangría: `- name` debe quedar alineado con el `- name: DIAS_VIGENCIA_DOCUMENTO` de arriba, y `value` dos espacios más adentro:

```yaml
          env:
            - name: DIAS_VIGENCIA_DOCUMENTO
              value: "90"
            # La versión 1.1.0 necesita esta variable para quedar lista (Clase 6).
            # Para usarla en este entorno, quita el # de las dos líneas siguientes:
            - name: CANAL_ATENCION
              value: "ventanilla-virtual"
```

**Paso 2.** Revisa antes de subir (lo que haría el workflow *Validar entornos*):

```bash
kubectl kustomize entornos/desarrollo | grep -A1 CANAL
git diff
git commit -am "desarrollo: CANAL_ATENCION para la 1.1.0"
git push
```

Debes ver en el primer comando:

```text
        - name: CANAL_ATENCION
          value: ventanilla-virtual
```

- **Si `kubectl kustomize` da un error de YAML (`did not find expected key` o similar):** la sangría quedó mal. Compárala con el ejemplo de arriba, espacio por espacio.

**Paso 3.** Desde `clases/clase-10`:

```bash
bash scripts/esperar.sh desarrollo
bash scripts/probar-entorno.sh desarrollo
```

```text
$ bash scripts/esperar.sh desarrollo Healthy a1ecab0
     0s  Synced · Degraded · commit 56b6e9b · pods listos 1/1
    24s  Synced · Progressing · commit a1ecab0 · pods listos 2/1
    30s  Synced · Healthy · commit a1ecab0 · pods listos 1/1
  ✔ desarrollo quedó Synced y Healthy (commit a1ecab0) en 30 s
```

Desarrollo queda en 1.1.0, *Healthy*, y las pruebas en `5 pasaron`. En `/salud` verás `"version":"1.1.0"`.

### Parte D · Promover a producción… ¿con todo? (10 minutos)

**Paso 1 · Predice.** Vas a promover la 1.1.0 a producción con el workflow, igual que en el ejercicio 3. ¿Qué crees que pasará? ______________________

**Paso 2.** En GitHub: **Actions** → **Promover versión** → **Run workflow** → `1.1.0`, motivo `Canal de atención` → espera a que **Promover a produccion** pida revisión.

**Paso 3 · Antes de aprobar,** revisa: desarrollo en 1.1.0, *Healthy*, P1 a P4 en verde. Todo bien… **Approve and deploy**.

**Paso 4.** Cuando el job termine, desde `clases/clase-10`:

```bash
MAX=300 bash scripts/esperar.sh produccion Degraded
bash scripts/estado.sh
```

```text
$ bash scripts/estado.sh
ENTORNO      SINCRONÍA   SALUD        COMMIT    VERSIÓN   PODS
desarrollo   Synced      Healthy      c40520c   1.1.0     1/1
produccion   Synced      Degraded     c40520c   1.1.0     2/2
```

¡*Degraded* en producción! ¿Qué se te olvidó? Mira `entornos/produccion/configuracion.yaml`: la variable sigue comentada. **Promoviste la versión, pero no su configuración.**

¿La ciudadanía se quedó sin servicio?

```bash
bash scripts/probar-entorno.sh produccion
```

```text
$ bash scripts/probar-entorno.sh produccion
Entorno: produccion
Verificando http://127.0.0.1:8092
P1 · El servicio está vivo e informa su versión
  ✔ /salud → 200 {"estado":"ok","pod":"villa-nube-59dd8dd858-stjck","version":"1.0.0"}
P2 · El servicio está listo: su base de datos responde
  ✔ /listo → 200 {"base_de_datos":"postgresql","estado":"listo","version":"1.0.0"}
P3 · Un ciudadano radica una solicitud y puede consultarla
  ✔ POST /solicitudes → 201 (id 35e444f4-fb56-4a34-a140-4b1744f631df)
  ✔ GET /solicitudes/35e444f4-fb56-4a34-a140-4b1744f631df → 200
P4 · La regla del negocio se cumple: un documento vencido se rechaza
  ✔ documento vencido → 422

Resultado: 5 pasaron, 0 fallaron
```

No: `"version":"1.0.0"` y `5 pasaron`. Los dos pods viejos siguen atendiendo (`maxUnavailable: 0`) y la sonda de *readiness* evitó que el pod nuevo recibiera tráfico. Las decisiones de la Clase 6 te salvaron hoy.

**Paso 5 · Arregla producción como arreglaste desarrollo:** en tu repositorio, `git pull`, quita los `#` en `entornos/produccion/configuracion.yaml`, `git commit -am "produccion: CANAL_ATENCION para la 1.1.0"`, `git push`. Y desde `clases/clase-10`:

```bash
bash scripts/esperar.sh produccion
bash scripts/probar-entorno.sh produccion
```

```text
$ bash scripts/esperar.sh produccion Healthy 425abe4
     0s  Synced · Degraded · commit c40520c · pods listos 2/2
    21s  Synced · Degraded · commit 425abe4 · pods listos 2/2
    24s  Synced · Progressing · commit 425abe4 · pods listos 2/2
    27s  Synced · Progressing · commit 425abe4 · pods listos 3/2
    39s  Synced · Healthy · commit 425abe4 · pods listos 2/2
  ✔ produccion quedó Synced y Healthy (commit 425abe4) en 39 s
```

**Paso 6 · Guarda tu evidencia.** Llena las filas 3 y 4 de `docs/registro-de-promociones.md` y súbelo:

```bash
git add docs/registro-de-promociones.md
git commit -m "Registro de promociones de la Clase 10"
git push
```

Mira el ejemplo resuelto en `ejemplos/registro-de-promociones-ejemplo.md` (en la carpeta del curso).

**Para entender.** Fíjate que el arreglo de producción **no pasó por la aprobación**: lo subiste directo a `main`. En un equipo real, la rama `main` estaría protegida y todo cambio entraría por *pull request* con revisión. Lo más sano: un solo pull request que cambie la versión **y** la configuración, revisado una vez.

**Piensa como arquitecto.** ¿Cómo evitarías que vuelva a pasar? Escribe dos ideas: una con personas (una regla del equipo) y otra con máquinas (una validación automática). ______________________

## Ejercicio 5 · El cambio a mano y el historial

*Individual · 10 minutos (práctica aplicada).*

**Qué vas a aprender:** qué le pasa al «arreglo de Laura» cuando Argo CD vigila, y dónde queda la historia de cada cambio.

> **Pista B:** lee `09-autorreparacion.txt`, `10-arreglo-a-mano.txt` y `11-historial.txt`.

**Paso 1 · Más copias a mano.** Desde `clases/clase-10`:

```bash
kubectl scale deployment villa-nube -n produccion --replicas=5
kubectl get deployment villa-nube -n produccion
```

Espera 20 segundos y repite el segundo comando:

```text
$ (20 segundos después) kubectl get deployment villa-nube -n produccion
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
villa-nube   2/2     2            2           8m15s
```

Volvió a 2. Los eventos cuentan lo que pasó:

```bash
kubectl get events -n produccion --field-selector reason=ScalingReplicaSet | tail -3
```

```text
$ kubectl get events -n produccion --field-selector reason=ScalingReplicaSet | tail -3
25s         Normal   ScalingReplicaSet   deployment/villa-nube      Scaled down replica set villa-nube-59dd8dd858 from 1 to 0
21s         Normal   ScalingReplicaSet   deployment/villa-nube      Scaled up replica set villa-nube-5d66bf765f from 2 to 5
20s         Normal   ScalingReplicaSet   deployment/villa-nube      Scaled down replica set villa-nube-5d66bf765f from 5 to 2
```

De 2 a 5 (tú) y de 5 a 2 (Argo CD), en el mismo minuto.

**Paso 2 · El arreglo del viernes.** Ahora cambia la versión de producción a mano, como haría alguien con prisa:

```bash
kubectl set image deployment/villa-nube api=villa-nube:1.0.0 -n produccion
kubectl get deployment villa-nube -n produccion -o jsonpath='{..image}'; echo
```

Espera 20 segundos y repite el segundo comando:

```text
$ (20 segundos después) kubectl get deployment villa-nube -n produccion -o jsonpath='{..image}'
villa-nube:1.1.0
```

Git dice 1.1.0, así que producción vuelve a 1.1.0. Si tenías la página de Argo CD abierta, verás un momento `OutOfSync` y después la sincronización automática (en *Sync status* → *Last sync*: *auto-sync*).

**Paso 3 · El historial.** En tu repositorio de entrega:

```bash
git log --format='%h  %an  %s'
```

```text
$ git log --format='%h  %an  %s'
425abe4  Estudiante  produccion: CANAL_ATENCION para la 1.1.0
c40520c  github-actions[bot]  Promover villa-nube 1.1.0 a produccion
a1ecab0  Estudiante  desarrollo: CANAL_ATENCION para la 1.1.0
56b6e9b  github-actions[bot]  Promover villa-nube 1.1.0 a desarrollo
e00a1d1  Estudiante  Revert "Promover villa-nube 1.2.0 a desarrollo"
27018de  github-actions[bot]  Promover villa-nube 1.2.0 a desarrollo
a54e5bc  Estudiante  Villa Nube: desarrollo y produccion en 1.0.0
```

Cada promoción, cada reversión y cada arreglo de configuración, con autor. Los commits de `github-actions[bot]` son los del workflow; ábrelos en GitHub y verás el **motivo**, **quién lo pidió** y, en los de producción, **quién lo aprobó**.

Y el historial de Argo CD para producción:

```bash
kubectl get application villa-nube-produccion -n argocd -o jsonpath='{range .status.history[*]}{.id} {.revision} {.deployedAt}{"\n"}{end}'
```

```text
$ kubectl get application villa-nube-produccion -n argocd -o jsonpath='{range .status.history[*]}{.id} {.revision} {.deployedAt}{"\n"}{end}'
0 a54e5bc 2026-12-16T00:27:37Z
1 c40520c 2026-12-16T00:33:09Z
2 425abe4 2026-12-16T00:35:09Z
```

Solo tiene los commits que **cambiaron producción**. Argo CD no volvió a aplicar producción cuando cambiaste desarrollo, aunque es el mismo repositorio.

**Para entender.** Con Argo CD mirando, un cambio a mano dura segundos. Eso **no** es un castigo: es la garantía de que lo que dice Git es lo que corre. Si en una emergencia hay que cambiar algo a mano, la regla es: anotarlo (Clase 8) y llevarlo a Git ese mismo día. Algunos equipos, en una emergencia, pausan el *self-heal* de esa aplicación a propósito, y lo dejan anotado.

**Piensa como arquitecto.** ¿En qué situación real querrías que Argo CD **no** deshiciera un cambio a mano? ¿Qué harías en vez de apagar el *self-heal* para siempre? ______________________

## Ejercicio 6 · Mesa del arquitecto

*En grupos de 4 o 5 · 25 minutos.*

**Qué vas a aprender:** a escoger con criterio entre herramientas que hacen lo mismo, a diseñar quién aprueba y a decidir qué le dejas hacer a un agente de IA en tu flujo de entrega.

**Parte A · ¿Con qué se entrega un cambio? (8 minutos).** Abran `ejercicios/mesa/comparativa-de-herramientas.md`. Hay seis herramientas (GitHub Actions, CodePipeline, Cloud Build con Cloud Deploy, Azure Pipelines, Argo CD y Flux) y tres situaciones: una alcaldía pequeña sin Kubernetes, un banco con 40 equipos en AWS y una startup con tres clústeres. Para cada situación, escojan herramienta y **un** criterio. Usen las tarjetas:

**Tarjetas de criterios:** costo · quién lo mantiene · dónde están los demás servicios · ¿hay Kubernetes? · cuántos entornos o clústeres · auditoría · facilidad para volver atrás.

**Parte B · ¿Quién aprueba? (8 minutos).** Abran `ejercicios/mesa/quien-aprueba.md`. Tres casos (banco, alcaldía, startup) y cinco preguntas. La más importante: en la alcaldía, quien aprueba no lee código. ¿Qué evidencia le darían para que su aprobación signifique algo?

**Parte C · El agente de IA que quiere desplegar (6 minutos).** Abran `ejercicios/mesa/propuesta-de-la-ia.md`. Un agente con acceso al repositorio y a `kubectl` propone siete cambios «para llegar más rápido a producción». Para cada uno: **aceptar**, **ajustar** o **rechazar**. Comparen sobre todo la 2 y la 3: las dos recuperan el servicio de noche. ¿Cuál deja que Git siga siendo la verdad?

Completen la frase: *«A un agente de IA en mi flujo de entrega le dejo ______, pero la decisión de ______ la toma una persona, y siempre queda en ______».*

**Parte D · Tu quinta decisión escrita (3 minutos).** Copia la plantilla de la Clase 5 (`clases/clase-05/adr/plantilla-adr.md`) como `docs/adr/ADR-005.md` en **tu proyecto** y escribe: **¿cómo llega un cambio a producción en tu proyecto, y por qué así?** Mira el ejemplo `adr/ADR-005-ejemplo-villa-nube.md`. Basta con tres opciones, una decisión y dos consecuencias. Si tu proyecto no usa Kubernetes, GitOps puede no ser la opción: también es una decisión válida, si dices por qué.

## Ejercicio 7 · Cierre del curso: mi mapa

*Individual y en plenaria · 20 minutos.*

**Qué vas a aprender:** a reconocer lo que puedes hacer hoy sin ayuda, a nombrar una decisión que cambió por una prueba y a escoger un siguiente paso realista.

![Diez clases, un solo recorrido](img/mapa-del-curso.png)

**Paso 1 · El recorrido (5 minutos, con el profesor).** Las diez clases fueron un solo camino: de una necesidad del negocio (Clase 2) a un servicio que se opera, se observa, se audita y se entrega con control (Clase 10). La pregunta de cada clase fue la misma: *¿cómo lo compruebo, y cómo lo comprobaría otra persona?*

**Paso 2 · Tu mapa (10 minutos, solo).** Copia la plantilla en tu proyecto, desde la carpeta de tu proyecto (cambia la ruta si tu carpeta del curso está en otro lugar):

```bash
mkdir -p docs
cp ../estudia-nube/clases/clase-10/plantillas/mi-mapa-del-curso.md docs/mi-mapa-del-curso.md
```

Llénalo. Tiene cinco partes:

1. **Lo que puedo hacer hoy**: una X por capa, de «no lo he hecho» a «lo puedo explicar a otro», con tu evidencia. Sé honesto: esto es para ti, no se califica.
2. **Una decisión que cambió por una prueba**: «antes creía… la prueba… ahora decido así».
3. **Una dificultad que ahora sé investigar**.
4. **Mi prioridad para seguir**: **una sola**, pequeña, para las próximas cuatro semanas, con cómo sabrás que la lograste.
5. **Lo que me llevo para mi trabajo**: una frase.

Mira el ejemplo en `ejemplos/mapa-del-curso-ejemplo.md`.

**Paso 3 · En voz alta (5 minutos).** Voluntarios: compartan la parte 2 (una decisión que cambió por una prueba). Una frase cada uno. En el chat, todos: la parte 4 (su prioridad).

Guarda y sube tu mapa:

```bash
git add docs/mi-mapa-del-curso.md docs/adr/ADR-005.md
git commit -m "Mapa del curso y ADR-005"
git push
```

**Si quieres seguir.** La guía temática `docs/guia-entrega-continua.md` (sección 11) tiene ocho pasos siguientes, de menor a mayor esfuerzo: llevar tu proyecto a un repositorio de entrega, sacar los secretos de Git, despliegue progresivo con Argo Rollouts, políticas como código y las métricas DORA, entre otros. Cada guía temática de las clases 5 a 9 tiene su propia sección «Para leer más».

## Ejercicio 8 · Exit ticket y despedida

*Individual · 5 minutos.* Responde en el formulario o por chat privado al profesor.

1. En una frase: ¿qué hace el pipeline y qué hace Argo CD en la entrega de hoy?
2. Argo CD decía *Healthy* con la 1.2.0. ¿Qué evidencia te hizo rechazarla?
3. ¿Qué **no** se devuelve con un `git revert`?
4. Del curso completo, ¿qué fue lo más útil y qué cambiarías?

**Antes de irte:**

- [ ] Tu `villa-nube-entrega` está en GitHub con `docs/registro-de-promociones.md` lleno.
- [ ] En tu proyecto: `docs/mi-mapa-del-curso.md` y `docs/adr/ADR-005.md`.
- [ ] Respondiste la encuesta de cierre del curso.
- [ ] Apaga el laboratorio para liberar memoria: `minikube stop` (lo puedes volver a encender cuando quieras con `minikube start`; Argo CD y tus aplicaciones siguen ahí).

## Comandos, problemas frecuentes y retos

### Problemas frecuentes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| `instalar-argocd.sh` se queda en «Esperando…» más de 5 minutos | Poca memoria o descarga lenta | `kubectl get pods -n argocd`. Si hay `Pending`: más memoria (`minikube delete` y `minikube start --memory=4096`). Si hay `ContainerCreating`: espera, está descargando |
| `conectar-repo.sh` dice `No pude leer ... sin clave` | Repositorio privado, mal escrito o sin `git push` | Hazlo público, revisa la dirección, `git push` |
| `estado.sh` dice `(sin aplicación...)` | No corriste `conectar-repo.sh` o lo corriste antes de instalar Argo CD | `bash scripts/conectar-repo.sh URL` |
| La aplicación muestra `Unknown` o `ComparisonError` | Argo CD no pudo armar el entorno (YAML mal escrito) | `kubectl kustomize entornos/desarrollo` en tu repositorio te dice la línea. Arregla, commit, push |
| `esperar.sh` no cambia después de un `git push` | Argo CD aún no revisa (hasta 30 s) o el push no se hizo | `git log origin/main --oneline -1` debe mostrar tu commit. Luego `bash scripts/sincronizar-ya.sh` |
| Los pods quedan en `ErrImageNeverPull` | Las imágenes no están dentro de minikube (lo borraste) | `bash scripts/construir-imagenes.sh --de-nuevo` |
| El job **Promover a desarrollo** falla en `git push` con `403` | El workflow no tiene permiso de escribir | Settings → Actions → General → *Workflow permissions* → *Read and write permissions* → Save |
| No aparece el botón **Review deployments** | El environment `produccion` no tiene revisores, o se llama distinto | Settings → Environments → `produccion` → *Required reviewers* con tu usuario |
| `git push` dice `refusing to allow ... workflow` | Tu token no tiene el permiso `workflow` | Token nuevo con `workflow`, o autoriza con el navegador |
| `git push` desde tu repositorio dice `rejected (fetch first)` | El workflow hizo un commit que no tienes | `git pull` y luego `git push` |
| La página de Argo CD no abre en `localhost:8080` | Se cerró la terminal de `abrir-argocd.sh` o el puerto está ocupado | Vuelve a correrlo. Si el 8080 está ocupado: `kubectl -n argocd port-forward svc/argocd-server 8081:80` y entra a `:8081` |

### Retos (si terminas antes)

- **La 2.0.0 y los datos.** Promueve la 2.0.0 a desarrollo (con su commit) y radica una solicitud. Después haz `git revert` de esa promoción. ¿La 1.0.0 vuelve a funcionar? ¿Por qué? Relaciónalo con lo que viste en la Clase 6 y con la sección 6 de la guía temática.
- **Separación de funciones.** Marca *Prevent self-review* en el environment `produccion` y lanza una promoción. ¿Qué pasa? ¿Cómo lo resolvería un equipo de dos personas?
- **Un tercer entorno.** Crea `entornos/pruebas/` (copia `desarrollo` y cambia el namespace), agrégalo como tercera aplicación en Argo CD (copia uno de los bloques de `argocd/aplicaciones.yaml.plantilla`) y cambia `promover.sh` para que a producción solo llegue lo que esté en `pruebas`.
- **Un cambio por pull request.** En tu repositorio, *Settings* → *Branches* → protege `main` (*Require a pull request before merging*). ¿Qué le pasa al workflow de promoción? ¿Qué tendría que hacer en vez de un commit directo?
- **Tu proyecto en GitOps.** Si tu proyecto ya corre en Kubernetes (Clase 6, `proyectos/`), crea `entornos/` para él y una aplicación de Argo CD que lo mire.

### Respuestas de «GitOps en 10 minutos»

1. **Una por versión**: `villa-nube:1.0.0` y `villa-nube:1.2.0` (se construyeron una sola vez, en la Clase 6 o con `construir-imagenes.sh`). Promover no construye: cambia qué versión usa cada entorno.
2. **Todavía no.** *Synced* y *Healthy* dicen que se aplicó lo que dice Git y que los pods pasaron sus sondas. Falta saber si la operación del usuario funciona: las pruebas de aceptación (P1 a P4) en desarrollo.
3. Argo CD ve que producción ya no es igual a Git (*OutOfSync*) y, con *self-heal*, la devuelve a la versión de Git en segundos (en el ensayo, menos de 20 s).
4. Porque **no aplica nada en el clúster**: solo hace commits en el repositorio. Quien aplica es Argo CD, que vive dentro del clúster.

**Más a fondo.** Entornos, promoción, aprobaciones, GitOps, Argo CD por dentro, secretos y cómo se hace con CodePipeline, Cloud Deploy y Azure Pipelines: `docs/guia-entrega-continua.md`.

> Material de apoyo generado con asistencia de IA y revisado por el profesor del curso.
