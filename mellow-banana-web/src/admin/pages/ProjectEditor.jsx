import { useNavigate, useParams } from 'react-router-dom'
import { useEditable } from '../useEditable'
import { deleteProject, loadIndustries, loadProjects, renameProject, saveProject } from '../db'
import { CATEGORIES } from '../../data/projects'
import BlockEditor from '../BlockEditor'
import { layoutLabel, makeBlock } from '../blocks'
import {
  BiInput,
  Button,
  Card,
  Checkbox,
  ListEditor,
  MediaInput,
  PageHeader,
  Select,
  TextInput,
} from '../ui'

const CATEGORY_LABELS = { marca: 'Marca', estrategia: 'Estrategia', empaque: 'Empaque' }

const blankProject = () => ({
  slug: '',
  published: false,
  featured: false,
  year: new Date().getFullYear(),
  industry: '',
  categories: [],
  client: { es: '', en: '' },
  shortTitle: { es: '', en: '' },
  tagline: { es: '', en: '' },
  sector: { es: '', en: '' },
  cover: '',
  coverAlt: { es: '', en: '' },
  intro: [{ es: '', en: '' }],
  blocks: [],
})

export default function ProjectEditor() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const isNew = slug === 'new'

  const { data, update, dirty, saving, status, save, loadError } = useEditable(
    async () => {
      const [projects, industries] = await Promise.all([loadProjects(), loadIndustries()])
      const index = projects.findIndex((p) => p.slug === slug)
      if (!isNew && index < 0) throw new Error(`No existe el proyecto “${slug}”.`)
      return {
        project: isNew ? blankProject() : projects[index],
        position: isNew ? projects.length : index,
        taken: projects.map((p) => p.slug).filter((s) => s !== slug),
        industries,
      }
    },
    async ({ project, position, taken }) => {
      if (!/^[a-z0-9-]+$/.test(project.slug))
        throw new Error('el identificador solo admite minúsculas, números y guiones.')
      if (taken.includes(project.slug)) throw new Error('ya hay otro proyecto con ese identificador.')
      if (isNew || project.slug === slug) await saveProject(project, position)
      else await renameProject(slug, project, position)
      if (project.slug !== slug) navigate(`/admin/projects/${project.slug}`, { replace: true })
    },
  )

  if (loadError) return <p className="pt-6 text-sm text-red-600">{loadError}</p>
  if (!data) return <p className="pt-6 text-sm text-neutral-500">Cargando…</p>

  const p = data.project
  const set = (field) => (value) => update((d) => ({ ...d, project: { ...d.project, [field]: value } }))

  const remove = async () => {
    if (!window.confirm(`¿Eliminar “${p.shortTitle?.es || slug}”? No se puede deshacer.`)) return
    await deleteProject(slug)
    navigate('/admin/projects')
  }

  return (
    <>
      <PageHeader
        title={isNew ? 'Nuevo proyecto' : p.shortTitle?.es || slug}
        description={isNew ? 'Se guarda como borrador hasta que marques “Publicado”.' : `/work/${slug}`}
        onSave={save}
        saving={saving}
        status={status}
        dirty={dirty}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/admin/projects')}>
              ← Volver
            </Button>
            {!isNew ? (
              <Button variant="danger" onClick={remove}>
                Eliminar
              </Button>
            ) : null}
          </>
        }
      />

      <div className="space-y-6">
        <Card title="General">
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput
              label="Identificador (URL)"
              hint="ej. federacion-colombiana"
              value={p.slug}
              onChange={(v) => set('slug')(v.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
            />
            <TextInput label="Año" type="number" value={p.year ?? ''} onChange={set('year')} />
            <Select
              label="Sector (filtro de Proyectos)"
              value={p.industry ?? ''}
              onChange={set('industry')}
              options={[
                { value: '', label: '— Sin sector —' },
                ...data.industries.map((i) => ({ value: i.key, label: i.label?.es || i.key })),
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-6">
            <Checkbox label="Publicado" checked={p.published !== false} onChange={set('published')} />
            <Checkbox label="Destacado en el inicio" checked={p.featured} onChange={set('featured')} />
          </div>
          <fieldset>
            <legend className="mb-1.5 text-xs font-medium tracking-wide text-neutral-600 uppercase">
              Categorías (filtros del carrusel del inicio)
            </legend>
            <div className="flex flex-wrap gap-6">
              {CATEGORIES.map((cat) => (
                <Checkbox
                  key={cat}
                  label={CATEGORY_LABELS[cat] ?? cat}
                  checked={p.categories.includes(cat)}
                  onChange={(on) =>
                    set('categories')(on ? [...p.categories, cat] : p.categories.filter((c) => c !== cat))
                  }
                />
              ))}
            </div>
          </fieldset>
        </Card>

        <Card
          title="Textos"
          description="La web abre en inglés. Escribe cada texto en ES y en EN; si dejas EN vacío, en inglés se muestra el español."
        >
          <BiInput label="Nombre corto (tarjetas)" value={p.shortTitle} onChange={set('shortTitle')} />
          <BiInput
            label="Cliente (título del caso)"
            hint="Puedes partirlo en líneas con Enter."
            multiline
            rows={2}
            value={p.client}
            onChange={set('client')}
          />
          <BiInput label="Etiqueta de sector (tarjetas)" hint="ej. Deporte" value={p.sector} onChange={set('sector')} />
          <BiInput label="Frase principal" multiline rows={2} value={p.tagline} onChange={set('tagline')} />
          <div>
            <p className="mb-1 text-xs font-medium tracking-wide text-neutral-600 uppercase">Introducción</p>
            <p className="mb-2 text-xs text-neutral-500">
              En la página se ve el primer párrafo y un botón “Ver más” que despliega el resto.
            </p>
            <ListEditor
              items={p.intro}
              onChange={set('intro')}
              create={() => ({ es: '', en: '' })}
              addLabel="Agregar párrafo"
              itemLabel={(_, i) => `Párrafo ${i + 1}`}
              render={(para, setPara) => (
                <BiInput label="Texto" multiline rich rows={8} value={para} onChange={setPara} />
              )}
            />
          </div>
        </Card>

        <Card title="Portada">
          <MediaInput
            label="Imagen de portada"
            folder="projects"
            hint="Recomendado: 1600 × 1200 px (horizontal 4:3), que es el recuadro de la página Proyectos. En el carrusel del inicio y en “Más proyectos” se muestra un poco más panorámica (16:10) y se recorta un poco arriba y abajo: deja lo importante en el centro."
            value={p.cover}
            onChange={set('cover')}
          />
          <BiInput label="Texto alternativo" value={p.coverAlt} onChange={set('coverAlt')} />
        </Card>

        <Card
          title="Caso de estudio"
          description="Bloques en el orden en que aparecen en la página. Sin bloques se muestra la portada con “Caso de estudio completo próximamente”."
        >
          <ListEditor
            items={p.blocks}
            onChange={set('blocks')}
            create={() => makeBlock('full')}
            addLabel="Agregar bloque"
            itemLabel={(b, i) => `Bloque ${i + 1} · ${layoutLabel(b)}`}
            render={(block, setBlock) => <BlockEditor block={block} onChange={setBlock} />}
          />
        </Card>
      </div>
    </>
  )
}
