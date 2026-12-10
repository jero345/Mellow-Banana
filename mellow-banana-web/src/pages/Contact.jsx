import CtaBand from '../components/CtaBand'
import ContactForm from '../components/ContactForm'
import AnimatedText from '../motion/AnimatedText'
import { useLang } from '../i18n/useLang'

export default function Contact() {
  const { t } = useLang()

  return (
    <>
      <section className="shell pt-32 pb-20 md:pt-40 md:pb-28">
        <AnimatedText as="h1" text={t('contact.title')} className="text-title text-yellow" delay={0.12} />
        <AnimatedText
          as="p"
          text={t('contact.p1')}
          className="mt-6 max-w-[34ch] text-title"
          delay={0.26}
          stagger={0.035}
        />
        <AnimatedText
          as="p"
          text={t('contact.p2')}
          className="mt-8 max-w-[34ch] text-title"
          delay={0.42}
          stagger={0.03}
        />
      </section>

      <CtaBand title={t('contact.cta.title')}>
        <ContactForm />
      </CtaBand>
    </>
  )
}
