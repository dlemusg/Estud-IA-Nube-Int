# Entrega continua y GitOps, sin miedo

Guía temática de apoyo a la Clase 10. Explica con más calma y más ejemplos lo que se usa en clase (entornos, promoción, aprobaciones, GitOps y Argo CD), y cómo se hace lo mismo con los pipelines propios de AWS, Google Cloud y Azure. No necesitas haberla leído para la clase; sirve para repasar, para profundizar, para los retos y para seguir después del curso.

## 1 · ¿Por qué importa cómo llega un cambio a producción?

En las clases anteriores aprendiste a **construir** (Clase 3), a **validar** (Clase 4), a **describir la infraestructura** (Clase 5), a **actualizar y volver atrás** (Clase 6), a **exponer** (Clase 7) y a **observar** (Clase 8). Falta una pregunta que une todo:

> ¿Cómo pasa una versión del computador de quien la escribió al servicio que usa la ciudadanía, **sin depender de la memoria de una persona** y **dejando rastro de cada paso**?

Si la respuesta es «Laura corre unos comandos», el sistema tiene tres problemas:

1. **Nadie sabe con certeza qué está corriendo.** Lo que dice el repositorio y lo que hay en el clúster pueden ser distintos.
2. **No hay rastro.** ¿Quién cambió la versión? ¿Por qué? ¿Quién lo autorizó?
3. **Volver atrás es adivinar.** «¿Cuál era la versión de antes?»

**Un ejemplo cotidiano.** En un restaurante, el menú impreso dice «bandeja paisa con aguacate». Un viernes se acaba el aguacate y el cocinero, para no parar, lo cambia por tajadas. Nadie actualiza el menú. El lunes llega el aguacate, pero el ayudante nuevo sigue sirviendo tajadas porque «así se hizo el viernes». ¿Qué vale: el menú o lo que sale de la cocina? En un buen restaurante, **el menú manda**, y si algo cambia, **se cambia el menú primero**. Eso es GitOps.

## 2 · Integración continua, entrega continua y despliegue continuo

Tres palabras que se parecen y se confunden:

| Término | Qué significa | En el curso |
|---|---|---|
| **Integración continua (CI)** | Cada cambio se valida automáticamente (pruebas, construcción) apenas llega al repositorio | Clase 4: el workflow que prueba Villa Nube |
| **Entrega continua (CD, *delivery*)** | Cada cambio validado queda **listo** para ir a producción; ir o no es una decisión (a veces humana) | Clase 10: desarrollo automático, producción con aprobación |
| **Despliegue continuo (CD, *deployment*)** | Cada cambio validado **llega solo** a producción, sin aprobación humana | Lo que hacen equipos con muchas pruebas y canary (Clase 6) |

Las dos CD se escriben igual. Cuando alguien diga «CD», pregunta: ¿llega solo o alguien decide?

**No es mejor una que otra.** El despliegue continuo exige pruebas muy buenas, despliegues progresivos y reversión automática. Para la mayoría de equipos que empiezan, **entrega continua con una aprobación bien informada** es el paso correcto.

## 3 · Entornos y promoción

### Qué es un entorno

Un **entorno** es una copia del sistema con un propósito. Los más comunes:

| Entorno | Para qué | Quién lo usa |
|---|---|---|
| **desarrollo** (*dev*) | Probar rápido, romper sin miedo | El equipo |
| **pruebas** o **staging** | Una copia lo más parecida posible a producción para la prueba final | El equipo, QA, a veces usuarios piloto |
| **producción** (*prod*) | El servicio real | La ciudadanía, los clientes |

En la Clase 5 creaste entornos con Terraform y *workspaces*. En la Clase 10 son **namespaces** de Kubernetes, uno por entorno, en el mismo clúster. En una empresa real, producción suele estar en **otro clúster** o incluso en **otra cuenta de nube**, para que un error en desarrollo no la pueda tocar.

### Promover: el mismo artefacto, entorno por entorno

![Cómo llega una versión a producción](../clases/clase-10/img/promocion.png)

**Promover** es llevar **la misma versión** que ya se probó en un entorno al siguiente. La palabra clave es *la misma*:

- ✔ Se construye la imagen `villa-nube:1.2.0` **una vez**, se prueba en desarrollo y **esa misma** imagen pasa a producción.
- ✘ Se construye una imagen para desarrollo y **otra** para producción «con el mismo código». Ya no es la misma: pudo cambiar una dependencia, la base de la imagen, una variable de construcción.

Por eso en la plantilla de la Clase 10 la promoción solo cambia **una línea**: `newTag`. La imagen no se reconstruye. Y `promover.sh` tiene una regla: **a producción solo llega lo que ya está en desarrollo**.

### Lo que es igual y lo que cambia: base y entornos

Si copias los manifiestos completos para cada entorno, tarde o temprano se diferencian sin que nadie lo note (*drift*, como en la Clase 5). La solución es separar:

```
base/                    lo que es IGUAL en todos los entornos
entornos/desarrollo/     solo lo que CAMBIA: versión, copias, variables
entornos/produccion/
```

La herramienta que usamos se llama **kustomize** y viene dentro de `kubectl`. No es un lenguaje nuevo: son archivos YAML que dicen «toma la base y cámbiale esto». Para ver el resultado final sin clúster:

```bash
kubectl kustomize entornos/produccion
```

Otra herramienta muy usada para lo mismo es **Helm** (plantillas con valores por entorno). Argo CD entiende las dos.

### kustomize paso a paso

kustomize trabaja con tres ideas: una **base**, unos **entornos** (también llamados *overlays*) y el **resultado armado**. Nadie edita el resultado: se arma cada vez.

**La base** (`base/kustomization.yaml`) solo lista los archivos comunes:

```yaml
resources:
  - base-de-datos.yaml
  - villa-nube.yaml
```

**Un entorno** (`entornos/produccion/kustomization.yaml`) dice qué cambia respecto a la base:

```yaml
namespace: produccion          # todo va a este namespace
resources:
  - ../../base                 # parte de la base
images:
  - name: villa-nube           # donde la base diga "image: villa-nube:…"
    newTag: "1.1.0"            # …pon esta versión
replicas:
  - name: villa-nube           # el Deployment llamado villa-nube
    count: 2                   # …con 2 copias
patches:
  - path: configuracion.yaml   # y súmale estas variables
```

**El parche** (`configuracion.yaml`) es un pedazo de Deployment con solo lo que se agrega o cambia. kustomize lo «funde» con la base usando los nombres: el contenedor `api` y las variables por su `name`. Lo que no menciona, se queda como estaba.

**El resultado armado** se ve con `kubectl kustomize entornos/produccion`. Un fragmento real:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: villa-nube
  namespace: produccion
spec:
  replicas: 2
  template:
    spec:
      containers:
      - name: api
        image: villa-nube:1.1.0
        env:
        - name: DIAS_VIGENCIA_DOCUMENTO
          value: "90"
        - name: CANAL_ATENCION
          value: ventanilla-virtual
        - name: DB_HOST
          value: villa-nube-db
```

**kustomize o Helm.** Las dos herramientas resuelven «lo mismo con diferencias por entorno», de forma distinta:

| | kustomize | Helm |
|---|---|---|
| Cómo | YAML normal + parches por entorno | Plantillas con huecos (`{{ .Values.replicas }}`) + un archivo de valores por entorno |
| Viene con | `kubectl` (no hay que instalar nada) | Se instala aparte |
| Bueno para | Tus propias aplicaciones, cambios pequeños por entorno | Instalar software de otros (una base de datos, Argo CD mismo), muchas opciones |
| Riesgo | Muchos parches se vuelven difíciles de seguir | Plantillas complejas que nadie entiende |

Argo CD entiende las dos. Muchos equipos usan Helm para lo que instalan de terceros y kustomize para lo propio.

### La configuración también se promueve

El error más común de la Clase 10 (y de la vida real): la versión nueva necesita una variable nueva (`CANAL_ATENCION` en la 1.1.0). Se agrega en desarrollo, funciona, se promueve la versión a producción… y **se olvida la variable**. Producción queda *Degraded*.

Dos formas de evitarlo:

1. **Promover versión y configuración en el mismo cambio** (un pull request que toca los dos).
2. **Que la aplicación no arranque sin su configuración** y que la sonda de *readiness* lo detecte (como la 1.1.0): así el error se ve en el rollout y no en la ciudadanía. Con `maxUnavailable: 0`, los pods viejos siguen atendiendo.

### ¿Uno o dos repositorios?

En la clase usaste **dos**: el del curso (con el código de Villa Nube) y tu `villa-nube-entrega` (solo configuración). Es la forma más común con GitOps:

| | Repositorio de la aplicación | Repositorio de entrega (configuración) |
|---|---|---|
| Qué tiene | Código, Dockerfile, pruebas, workflow de CI | `base/`, `entornos/`, qué versión corre dónde |
| Quién lo cambia | Desarrolladores, muchas veces al día | El pipeline de promoción y quien aprueba |
| Su historial cuenta | Cómo cambió el código | Qué llegó a cada entorno, cuándo y quién lo autorizó |
| Quién lo lee | El CI | Argo CD |

Separarlos evita dos problemas: que cada commit de código dispare una sincronización, y que quien puede tocar el código pueda, sin más, cambiar producción. En proyectos pequeños también funciona **un solo repositorio** con una carpeta `entornos/`: es más simple, pero el historial mezcla código y despliegues.

### Del commit a la imagen: el flujo completo

En la clase las imágenes ya estaban construidas (Clase 6). En un equipo real el flujo completo junta las Clases 4 y 10:

1. Alguien hace *merge* de un cambio de código en el **repositorio de la aplicación**.
2. El CI (Clase 4) prueba, construye la imagen y la publica en un registro con una **versión fija** (`1.3.0` o el SHA del commit).
3. El mismo CI abre un **pull request** en el **repositorio de entrega** que cambia `newTag` en `entornos/desarrollo`.
4. Alguien revisa y acepta ese pull request (o se acepta solo, si las pruebas pasan). Argo CD lo aplica en desarrollo.
5. Se prueba en desarrollo. La promoción a producción es otro pull request (o el workflow de la clase), **con aprobación**.

Un ejemplo ilustrativo del paso 2 y 3 con GitHub Actions (no se ejecuta en el curso):

```yaml
jobs:
  publicar:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write          # publicar en GHCR
    steps:
      - uses: actions/checkout@v6
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/mi-org/villa-nube:${{ github.sha }}

  pedir-promocion:
    needs: publicar
    runs-on: ubuntu-latest
    steps:
      # Un token con permiso de escritura SOLO en el repositorio de entrega
      - run: |
          git clone https://x-access-token:${{ secrets.ENTREGA_TOKEN }}@github.com/mi-org/villa-nube-entrega
          cd villa-nube-entrega
          git checkout -b version-${{ github.sha }}
          sed -i "s/newTag: .*/newTag: \"${{ github.sha }}\"/" entornos/desarrollo/kustomization.yaml
          git commit -am "desarrollo: villa-nube ${{ github.sha }}"
          git push origin HEAD
          gh pr create --title "desarrollo: villa-nube ${{ github.sha }}" --body "Construida por ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
        env:
          GH_TOKEN: ${{ secrets.ENTREGA_TOKEN }}
```

Fíjate en el token: el CI de la aplicación **no** tiene credenciales del clúster, solo permiso de abrir pull requests en el repositorio de entrega. Hay herramientas que automatizan el paso 3 (Argo CD Image Updater, Flux Image Automation), pero el principio es el mismo: la versión nueva entra a Git, no al clúster.

## 4 · Aprobaciones: quién decide y con qué información

### En GitHub: *Environments*

Un *environment* de GitHub es un nombre (por ejemplo `produccion`) al que un job se asocia con `environment: produccion`. Al environment le pones **reglas de protección**:

| Regla | Qué hace | Para qué sirve |
|---|---|---|
| **Required reviewers** | El job se detiene hasta que una de las personas (o equipos) de la lista apruebe. Puedes poner hasta 6 | La aprobación humana |
| **Prevent self-review** | Quien lanzó el workflow no puede aprobarlo | Separación de funciones (bancos, sector público) |
| **Wait timer** | Espera N minutos antes de seguir | Dar tiempo a cancelar, o a que termine una observación |
| **Deployment branches and tags** | Solo ciertas ramas pueden desplegar a ese entorno | Que nadie despliegue a producción desde una rama de prueba |

Además, cada environment puede tener sus propios **secretos y variables**: la clave de producción solo la ven los jobs de producción.

**Disponibilidad.** En repositorios **públicos**, los environments con revisores funcionan en todos los planes. En repositorios **privados** depende del plan de la cuenta o la organización (en los planes gratuitos no está). Por eso en clase el repositorio de entrega es público.

Cuando el job llega a un environment con revisores, GitHub muestra la ejecución como **Waiting** y un botón **Review deployments**. Quien revisa escoge el entorno, puede escribir un comentario y pulsa **Approve and deploy** o **Reject**. La aprobación queda registrada en la ejecución y en la pestaña de *deployments* del repositorio; el workflow de la plantilla además la copia en el mensaje del commit.

### Qué significa aprobar

Una aprobación solo vale lo que vale la información de quien aprueba. «Aprobé porque el pipeline salió verde» no es una decisión: el pipeline ya lo había dicho. Antes de aprobar producción, quien revisa debería ver:

1. **Qué cambia**: la versión, la configuración, el motivo.
2. **Qué pasó en el entorno anterior**: no solo que Argo CD diga *Healthy*, sino las **pruebas de aceptación** de la operación del usuario (P1 a P4). La 1.2.0 es *Healthy* y no deja radicar.
3. **Cómo se vuelve atrás** si sale mal, y cuánto tarda.
4. **Cuándo**: ¿es un buen momento? (no un lunes a las 8 a. m. en una alcaldía, no un viernes a las 6 p. m.).

Si la persona que aprueba no lee código (caso de la alcaldía), la evidencia debe estar en palabras y resultados: «P1 a P4 pasaron en desarrollo a las 10:32 con la 1.1.0; la configuración nueva es `CANAL_ATENCION` y ya está en producción».

### Un ejemplo de solicitud de aprobación que sirve

Así se vería el mensaje que acompaña una promoción a producción, escrito para alguien que no lee código:

> **Promover Villa Nube 1.1.0 a producción**
> - **Qué cambia:** la versión 1.1.0 muestra a la ciudadanía el canal de atención en cada solicitud. Necesita la variable `CANAL_ATENCION`, que ya está en la configuración de producción (commit `425abe4`).
> - **Qué se probó:** en desarrollo, a las 10:32, las 4 pruebas de aceptación pasaron (radicar, consultar, documento vencido, salud).
> - **Riesgo:** bajo. Si los pods nuevos no quedan listos, los de la versión anterior siguen atendiendo.
> - **Cómo se vuelve atrás:** `git revert` de este commit; Argo CD lo aplica en menos de un minuto.
> - **Cuándo:** hoy a las 3 p. m., fuera del pico de la mañana.

Cinco líneas, y quien aprueba puede decidir sin abrir una terminal.

### ¿Y si la aprobación humana es «teatro»?

A veces lo es: alguien aprueba sin mirar porque hay veinte aprobaciones al día. Cuando eso pasa, la aprobación da una **falsa sensación de control**. Los equipos que despliegan muchas veces al día la reemplazan por controles automáticos: pruebas de aceptación en el pipeline, **canary** con métricas (Clase 6), **alertas** (Clase 8) y **reversión automática** (herramientas como Argo Rollouts o Flagger). La decisión sigue existiendo; la toma una regla que se escribió con calma, no una persona apurada.

## 5 · GitOps

### La idea

**GitOps** es operar un sistema con Git como **única fuente de verdad**: lo que dice el repositorio es lo que debe estar corriendo, y un programa se encarga, **todo el tiempo**, de que así sea.

La comunidad OpenGitOps lo resume en cuatro principios:

| Principio | En palabras simples | En la Clase 10 |
|---|---|---|
| **Declarativo** | Se describe **cómo debe quedar**, no los pasos para llegar | Los YAML de `base/` y `entornos/` |
| **Versionado e inmutable** | Ese estado deseado vive en un sistema con historial que no se reescribe | Git: cada cambio es un commit con autor y fecha |
| **Extraído automáticamente** | Un agente **trae** el estado deseado desde el repositorio | Argo CD lee el repositorio cada 30 s |
| **Reconciliado continuamente** | El agente compara lo real con lo deseado y corrige la diferencia | *self-heal*: el `kubectl scale` a mano se deshace |

### *Push* contra *pull*

![¿Quién cambia el clúster? Push contra pull](../clases/clase-10/img/push-pull.png)

| | *Push* (el pipeline empuja) | *Pull* (GitOps: el clúster jala) |
|---|---|---|
| ¿Quién aplica? | El pipeline corre `kubectl apply` | Un agente dentro del clúster (Argo CD, Flux) |
| ¿Quién tiene la llave del clúster? | El pipeline (y quien lo pueda modificar) | Solo el agente, que vive adentro |
| ¿Cuándo se compara? | Una vez, al desplegar | Siempre |
| ¿Un cambio a mano? | Sobrevive hasta el próximo despliegue (y lo borra sin avisar: el caso del viernes) | Se detecta (*OutOfSync*) y se deshace (*self-heal*) o se alerta |
| ¿Volver atrás? | Correr el despliegue anterior o `rollout undo` | `git revert` |
| ¿Sirve sin Kubernetes? | Sí, para cualquier cosa | Casi siempre es para Kubernetes |

Fíjate en la segunda fila: con GitOps, **el pipeline no necesita credenciales del clúster**. Solo escribe en Git. Eso reduce mucho lo que un atacante podría hacer si se roba el token del pipeline.

### Argo CD y Flux

Son las dos herramientas de GitOps más usadas, y las dos son proyectos graduados de la CNCF (la fundación que también cuida Kubernetes).

- **Argo CD** tiene una página web muy clara: ves cada aplicación, sus objetos, si están sincronizados y sanos, y el historial. Es la que usamos en clase.
- **Flux** no tiene página propia: todo se maneja con archivos y comandos. Es más liviano y muy usado cuando hay muchos clústeres.

## 6 · Argo CD por dentro

### La *Application*

Todo en Argo CD gira alrededor de un objeto `Application` (está en `clases/clase-10/argocd/aplicaciones.yaml.plantilla`). Dice tres cosas:

- **source**: qué mirar (repositorio, rama, carpeta).
- **destination**: dónde aplicarlo (clúster y namespace).
- **syncPolicy**: cómo. Con `automated` aplica solo cuando Git cambia; con `prune: true` borra del clúster lo que borraste de Git; con `selfHeal: true` deshace los cambios a mano.

### La Application, línea por línea

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: villa-nube-produccion       # el nombre que ves en la página de Argo CD
  namespace: argocd                 # las Applications viven donde vive Argo CD
spec:
  project: default                  # un "proyecto" de Argo CD limita qué repos y destinos se permiten
  source:
    repoURL: https://github.com/TU-USUARIO/villa-nube-entrega
    targetRevision: main            # rama, etiqueta o commit
    path: entornos/produccion       # la carpeta que se arma con kustomize
  destination:
    server: https://kubernetes.default.svc   # "este mismo clúster"
    namespace: produccion
  syncPolicy:
    automated:                      # sin esto, Argo CD solo AVISA que hay diferencias
      prune: true                   # borra del clúster lo que borraste de Git
      selfHeal: true                # deshace los cambios hechos a mano
    syncOptions:
      - CreateNamespace=true        # crea el namespace si no existe
```

Sin `automated`, Argo CD sirve de **detector**: muestra `OutOfSync` y espera a que alguien pulse **Sync**. Algunos equipos lo usan así en producción al empezar, para ganar confianza.

### Qué hace Argo CD en cada vuelta

Cada 30 s en el laboratorio (por defecto, cada 2 o 3 minutos), para cada Application:

1. **Trae** el repositorio en la rama indicada (el componente *repo-server*).
2. **Arma** los manifiestos: aquí, `kustomize build entornos/produccion`.
3. **Compara** lo armado con lo que hay en el clúster, objeto por objeto, campo por campo.
4. **Decide la sincronía**: igual → `Synced`; distinto → `OutOfSync`.
5. Si hay `automated` y está `OutOfSync`, **aplica** la diferencia (el componente *application-controller*).
6. **Evalúa la salud** de cada objeto (un Deployment: ¿terminó su rollout?; un PVC: ¿está ligado?) y la resume en la salud de la aplicación.

### Dos preguntas distintas: sincronía y salud

![Lo que te dice Argo CD](../clases/clase-10/img/estados-argocd.png)

| Estado | Pregunta que responde | Valores |
|---|---|---|
| **Sincronía** (*sync status*) | ¿El clúster es igual a Git? | `Synced`, `OutOfSync` |
| **Salud** (*health status*) | ¿Lo que corre quedó listo? | `Healthy`, `Progressing`, `Degraded`, `Missing`, `Suspended` |

Puedes estar **Synced y Degraded** a la vez (la 1.1.0 sin su variable: se aplicó lo que dice Git, pero no queda lista). Y **Synced y Healthy** con un error que solo ve el usuario (la 1.2.0). Argo CD sabe de sondas y rollouts; **no** sabe si se puede radicar. Eso lo dicen tus pruebas.

### Cada cuánto mira

Por defecto, Argo CD revisa el repositorio cada 2 o 3 minutos (`timeout.reconciliation`, más un pequeño margen al azar). En el laboratorio lo bajamos a 30 s para no esperar. En producción real se configura un **webhook**: GitHub avisa a Argo CD en el momento del `push`, y la revisión periódica queda como respaldo. El botón **Refresh** (o `scripts/sincronizar-ya.sh`) pide una revisión inmediata.

### Opciones útiles que vas a encontrar

| Opción | Qué hace | Cuándo usarla |
|---|---|---|
| `CreateNamespace=true` | Crea el namespace destino | Casi siempre, como en la clase |
| `PruneLast=true` | Borra lo sobrante al final de la sincronización | Cuando el orden importa |
| `ServerSideApply=true` | Aplica del lado del servidor | Manifiestos muy grandes (como los del propio Argo CD) |
| `ignoreDifferences` | Ignora campos que otro controla | Un autoescalador (HPA) cambia `replicas`: si no lo ignoras, *self-heal* pelea con él |

El último caso es real y frecuente. Si un *HorizontalPodAutoscaler* sube las réplicas a 6 por carga y Git dice 2, Argo CD las bajaría a 2 en segundos. La solución:

```yaml
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas
  syncPolicy:
    syncOptions:
      - RespectIgnoreDifferences=true
```

### Muchas aplicaciones: ApplicationSet

Escribiste dos Applications casi iguales. Con diez entornos o tres clústeres, copiarlas se vuelve un problema. Un **ApplicationSet** las genera desde una lista (en el laboratorio su controlador está apagado para ahorrar memoria):

```yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: villa-nube
  namespace: argocd
spec:
  goTemplate: true
  generators:
    - list:
        elements:
          - entorno: desarrollo
          - entorno: produccion
  template:
    metadata:
      name: "villa-nube-{{.entorno}}"
    spec:
      project: default
      source:
        repoURL: https://github.com/TU-USUARIO/villa-nube-entrega
        targetRevision: main
        path: "entornos/{{.entorno}}"
      destination:
        server: https://kubernetes.default.svc
        namespace: "{{.entorno}}"
      syncPolicy:
        automated: { prune: true, selfHeal: true }
        syncOptions: [CreateNamespace=true]
```

Otros generadores crean una aplicación por cada carpeta del repositorio (`git`) o por cada clúster registrado (`clusters`).

### Volver atrás: Git, no el botón

Argo CD tiene un botón **History and Rollback**. Con la sincronización automática activa **no se puede usar**, y es a propósito: si vuelves atrás en el clúster pero Git sigue diciendo la versión nueva, en 30 s Argo CD la vuelve a poner. La forma GitOps es:

```bash
git revert --no-edit <commit-de-la-promoción>
git push
```

El historial queda completo: la promoción y su reversión, cada una con autor, fecha y motivo.

**Lo que `git revert` no devuelve.** Los **datos**. Si la versión 2.0.0 renombró una columna de la base de datos (Clase 6), volver a la imagen 1.0.0 no deshace ese cambio: la 1.0.0 busca una columna que ya no existe. Los cambios de datos necesitan su propio plan (migraciones que se pueden revertir, o compatibles hacia atrás).

## 7 · Lo mismo con los pipelines de cada nube

Los conceptos son los mismos en todas partes: **construir una vez**, **promover entre entornos**, **aprobar antes de producción** y **dejar rastro**. Cambian los nombres y dónde se escribe la configuración. Los ejemplos siguientes son ilustrativos (no se ejecutan en el curso) y usan Villa Nube.

### GitHub Actions (lo que usaste)

```yaml
jobs:
  produccion:
    needs: desarrollo
    runs-on: ubuntu-latest
    environment: produccion        # ← aquí se detiene si el environment tiene revisores
    steps:
      - uses: actions/checkout@v6
      - run: bash scripts/promover.sh produccion "$VERSION"
```

### AWS: CodeBuild + CodePipeline

**CodeBuild** construye con un archivo `buildspec.yml` en el repositorio:

```yaml
version: 0.2
phases:
  pre_build:
    commands:
      - aws ecr get-login-password | docker login --username AWS --password-stdin $REGISTRO
  build:
    commands:
      - docker build -t $REGISTRO/villa-nube:$CODEBUILD_RESOLVED_SOURCE_VERSION .
  post_build:
    commands:
      - docker push $REGISTRO/villa-nube:$CODEBUILD_RESOLVED_SOURCE_VERSION
```

**CodePipeline** encadena etapas (*stages*): fuente → construcción → desplegar en desarrollo → **aprobación manual** → desplegar en producción. La aprobación es una acción de la categoría `Approval` con el proveedor `Manual`; puede avisar por correo con SNS y la decide alguien con permiso en IAM. Para Kubernetes en AWS (EKS) es común combinar CodePipeline para construir con Argo CD o Flux para aplicar.

### Google Cloud: Cloud Build + Cloud Deploy

**Cloud Build** construye con un `cloudbuild.yaml`:

```yaml
steps:
  - name: gcr.io/cloud-builders/docker
    args: ["build", "-t", "us-central1-docker.pkg.dev/$PROJECT_ID/villa-nube/api:$SHORT_SHA", "."]
images:
  - us-central1-docker.pkg.dev/$PROJECT_ID/villa-nube/api:$SHORT_SHA
```

**Cloud Deploy** hace la promoción entre entornos (*targets*) con un pipeline en serie. Al *target* de producción se le pone `requireApproval: true`:

```yaml
apiVersion: deploy.cloud.google.com/v1
kind: DeliveryPipeline
metadata:
  name: villa-nube
serialPipeline:
  stages:
    - targetId: desarrollo
    - targetId: produccion
---
apiVersion: deploy.cloud.google.com/v1
kind: Target
metadata:
  name: produccion
requireApproval: true
gke:
  cluster: projects/MI-PROYECTO/locations/us-central1/clusters/villa-nube
```

Los comandos son casi la clase entera en tres líneas: `gcloud deploy releases create` (nueva versión, va a desarrollo), `gcloud deploy releases promote` (pide pasar a producción) y `gcloud deploy rollouts approve` (alguien aprueba).

### Azure: Azure Pipelines

En Azure DevOps, un pipeline YAML tiene etapas (*stages*) y trabajos de despliegue que apuntan a un **environment**:

```yaml
stages:
  - stage: Desarrollo
    jobs:
      - deployment: Desplegar
        environment: desarrollo
        strategy:
          runOnce:
            deploy:
              steps:
                - script: bash scripts/promover.sh desarrollo $(VERSION)
  - stage: Produccion
    dependsOn: Desarrollo
    jobs:
      - deployment: Desplegar
        environment: produccion     # ← las aprobaciones se configuran en el environment
        strategy:
          runOnce:
            deploy:
              steps:
                - script: bash scripts/promover.sh produccion $(VERSION)
```

Igual que en GitHub, la aprobación no se escribe en el YAML: se configura en el environment (*Approvals and checks*).

### Tabla de equivalencias

| Concepto | GitHub | AWS | Google Cloud | Azure |
|---|---|---|---|---|
| Construir y probar | GitHub Actions | CodeBuild | Cloud Build | Azure Pipelines |
| Encadenar etapas | Jobs con `needs` | CodePipeline | Cloud Deploy (*delivery pipeline*) | Stages |
| Entorno con reglas | *Environment* | Etapa + acción de aprobación | *Target* | *Environment* |
| Aprobación | *Required reviewers* | Acción `Approval` / `Manual` | `requireApproval` + `rollouts approve` | *Approvals and checks* |
| Registro de imágenes | GHCR | ECR | Artifact Registry | ACR |
| GitOps gestionado | — | EKS con complemento de Argo CD | Config Sync (GKE) | Extensión de Flux (AKS) |

## 8 · Secretos en GitOps

En la plantilla de clase, la clave de la base de datos está escrita en Git (`base/base-de-datos.yaml`). **Es un atajo de laboratorio.** En GitOps real, todo el equipo lee el repositorio, y a veces el repositorio es público: una clave en Git es una clave publicada.

Tres formas comunes de resolverlo:

| Opción | Cómo funciona | Cuándo |
|---|---|---|
| **Sealed Secrets** | Cifras el secreto con una llave pública; en Git va cifrado; solo el controlador dentro del clúster lo puede abrir | Un solo clúster, equipo pequeño |
| **SOPS** | Cifras los valores del YAML con una llave (de la nube o propia); Argo CD o Flux los descifran al aplicar | Quieres el secreto junto a la configuración |
| **External Secrets** | En Git va solo **dónde** está el secreto; el operador lo trae de AWS Secrets Manager, Google Secret Manager o Azure Key Vault | Ya usas un almacén de secretos de la nube |

Un ejemplo con Sealed Secrets (ilustrativo):

```bash
# 1. El Secret normal, solo en tu computador (nunca en Git)
kubectl create secret generic villa-nube-db -n produccion \
  --from-literal=POSTGRES_PASSWORD='una-clave-larga' --dry-run=client -o yaml > secreto.yaml

# 2. Se cifra con la llave pública del controlador del clúster
kubeseal --format yaml < secreto.yaml > entornos/produccion/secreto-sellado.yaml
rm secreto.yaml

# 3. Lo cifrado sí va a Git; solo el clúster lo puede abrir
git add entornos/produccion/secreto-sellado.yaml && git commit -m "produccion: clave sellada"
```

## 9 · Errores comunes

| Error | Qué pasa | Cómo evitarlo |
|---|---|---|
| Arreglar producción con `kubectl` y no llevarlo a Git | Con *self-heal*, Argo CD lo deshace en segundos; sin él, el siguiente despliegue lo borra | Toda corrección termina en un commit, aunque sea de emergencia |
| Promover la versión y olvidar su configuración | Producción queda *Degraded* (o peor, funcionando mal) | Versión y configuración en el mismo cambio |
| Aprobar porque Argo CD dice *Healthy* | Se aprueba la 1.2.0 | Mirar las pruebas de la operación del usuario |
| Usar la etiqueta `latest` | No se sabe qué versión corre; Git no cambia aunque la imagen sí | Versiones fijas (`1.2.0`) o el *digest* de la imagen |
| Desactivar *self-heal* «porque estorba» | El clúster se aleja de Git sin que nadie lo note | Si algo estorba, se cambia en Git |
| Repositorio de entrega privado sin dar acceso a Argo CD | La aplicación queda en error (*repository not found*) | Credenciales de solo lectura para Argo CD (una *deploy key*) |
| Volver atrás con `rollout undo` teniendo GitOps | Argo CD vuelve a poner la versión de Git | `git revert` |
| Creer que `git revert` arregla los datos | La versión vieja no entiende el esquema nuevo | Migraciones compatibles hacia atrás |

## 10 · Casos por sector

Ejemplos ilustrativos, construidos a partir de prácticas comunes. No son empresas reales.

**Banca y sector regulado.** El problema no es la velocidad sino la **evidencia**: cada cambio a producción debe tener autor, aprobación y registro para la auditoría.

- Producción en un clúster y una cuenta separados; solo Argo CD aplica allí.
- *Required reviewers* con *Prevent self-review*: quien pide no aprueba.
- Ventanas de cambio y un comité para los cambios grandes; los pequeños, con aprobación de un par.
- El historial de Git del repositorio de entrega **es** el registro de cambios que pide el auditor.

**Sector público.** Los equipos y los contratistas cambian con cada contrato o administración.

- El repositorio de entrega es parte de lo que se entrega: lo que no está en Git, no se recibe.
- Quien aprueba muchas veces no es técnico: la solicitud de aprobación se escribe en palabras (sección 4).
- Cambios fuera de los picos de atención (lunes temprano, cierres de trámites, diciembre).

**Startup.** Despliegan muchas veces al día; una aprobación humana para cada cambio los frena.

- Entrega continua hasta desarrollo, despliegue progresivo (canary) en producción con reversión automática por métricas.
- La aprobación humana se reserva para cambios de base de datos o de infraestructura.
- Varios clústeres (uno por país) desde un solo repositorio, con ApplicationSets.

**Comercio con picos de demanda.** El Black Friday multiplica el tráfico unas semanas al año.

- La capacidad (réplicas, tamaños) se sube **antes** de la temporada con un pull request revisado, no a mano la noche del pico.
- Con autoescalado, `ignoreDifferences` en las réplicas (sección 6).
- Congelamiento de cambios (*change freeze*) en los días pico: el workflow de promoción a producción no corre esos días.

## 11 · Lo que sigue después del curso

Si quieres seguir por este camino, estos son los siguientes pasos naturales (de menor a mayor esfuerzo):

1. **Llevar tu proyecto a un repositorio de entrega** como el de la clase, con dos entornos y aprobación.
2. **Sacar los secretos de Git** con Sealed Secrets o External Secrets.
3. **Webhook** de GitHub a Argo CD para que no espere la revisión periódica.
4. **Imagen construida por CI y versión escrita por CI**: el workflow de la Clase 4 publica la imagen en un registro y abre un pull request que cambia `newTag` en desarrollo.
5. **Despliegue progresivo** con Argo Rollouts: canary por etapas (5 %, 25 %, 100 %) que se revierte solo si suben los errores (Clases 6 y 8 juntas).
6. **Muchos entornos o clústeres** con *ApplicationSets* de Argo CD.
7. **Políticas como código** (Kyverno, OPA Gatekeeper): reglas que impiden aplicar algo que viola una norma (por ejemplo, imágenes `latest` o contenedores como root).
8. **Medir la entrega** con las cuatro métricas DORA: frecuencia de despliegue, tiempo desde el commit hasta producción, porcentaje de cambios que fallan y tiempo para recuperarse.

## Glosario

| Término | Significado |
|---|---|
| Application (Argo CD) | El objeto que dice qué carpeta de qué repositorio aplicar en qué namespace |
| ApplicationSet | Genera muchas Applications desde una plantilla y una lista |
| Base / overlay | En kustomize, lo común y lo propio de cada entorno |
| Change freeze | Periodo en que no se permiten cambios a producción |
| Deployment protection rule | Regla de un environment de GitHub que debe cumplirse antes de seguir (revisores, espera, una verificación externa) |
| Drift / deriva | Diferencia entre lo que dice el código y lo que hay realmente |
| Entrega continua | Cada cambio queda listo para producción; alguien decide |
| Despliegue continuo | Cada cambio llega solo a producción |
| Environment (GitHub) | Un nombre con reglas de protección y secretos propios, al que se asocia un job |
| GitOps | Git como única fuente de verdad; un agente reconcilia el clúster con Git |
| Health / salud | Si lo que corre quedó listo (`Healthy`, `Progressing`, `Degraded`) |
| Promover | Llevar la misma versión al siguiente entorno |
| Prune | Borrar del clúster lo que se borró de Git |
| Reconciliar | Comparar lo deseado con lo real y corregir la diferencia |
| Refresh | Pedir a Argo CD que revise Git ahora |
| Self-heal | Deshacer automáticamente los cambios hechos a mano |
| Sync / sincronía | Si el clúster es igual a Git (`Synced`, `OutOfSync`) |
| Webhook | Aviso de GitHub a Argo CD en el momento del push |

## 12 · Preguntas para comprobar

1. ¿Cuál es la diferencia entre entrega continua y despliegue continuo? ¿Cuál usaste hoy?
2. ¿Por qué la promoción no reconstruye la imagen?
3. Argo CD dice *Synced* y *Healthy*. ¿Qué te falta saber antes de aprobar producción?
4. ¿Por qué el pipeline de la clase no necesita credenciales del clúster?
5. Alguien corre `kubectl scale deployment villa-nube -n produccion --replicas=5`. ¿Qué pasa con *self-heal* y qué pasaría sin él?
6. ¿Por qué no se usa el botón *Rollback* de Argo CD con la sincronización automática?
7. ¿Qué no se devuelve con `git revert`?
8. En un banco, ¿qué regla de *Environments* usarías para la separación de funciones?

**Respuestas breves.** (1) En la entrega continua el cambio queda listo y alguien decide; en el despliegue continuo llega solo. Hoy, entrega continua. (2) Para que a producción llegue exactamente lo que se probó. (3) Si la operación del usuario funciona: las pruebas de aceptación. (4) Porque solo escribe en Git; quien aplica es Argo CD, desde dentro. (5) Con *self-heal*, Argo CD lo devuelve a 2 en segundos; sin él, la aplicación queda *OutOfSync* hasta que alguien sincronice. (6) Porque Git sigue diciendo la versión nueva y Argo CD la volvería a poner; se revierte en Git. (7) Los cambios de datos y de esquema. (8) *Required reviewers* con *Prevent self-review*.

## Para leer más (fuentes oficiales)

- Principios de GitOps (OpenGitOps): opengitops.dev
- Argo CD: argo-cd.readthedocs.io (conceptos, *Automated Sync Policy*, *Health*)
- Flux: fluxcd.io/flux/concepts
- kustomize: kubectl.docs.kubernetes.io/references/kustomize
- GitHub Environments: docs.github.com → *Managing environments for deployment*
- AWS CodePipeline (aprobaciones manuales): docs.aws.amazon.com/codepipeline → *Manage approval actions*
- Google Cloud Deploy (promoción y aprobación): cloud.google.com/deploy/docs
- Azure Pipelines (*Approvals and checks*): learn.microsoft.com/azure/devops/pipelines/process/approvals
- Las cuatro métricas DORA: dora.dev

> Material de apoyo generado con asistencia de IA y revisado por el profesor del curso.
