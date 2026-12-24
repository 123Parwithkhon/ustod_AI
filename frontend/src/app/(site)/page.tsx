import { Faq } from "@/components/landing/faq";
import { Hero, Lanes } from "@/components/landing/hero";
import { MaterialsDemo } from "@/components/landing/materials-demo";
import { RoleSteps } from "@/components/landing/role-steps";
import { ShieldDemo } from "@/components/landing/shield-demo";
import { getI18n } from "@/i18n/server";

export default async function HomePage() {
  const { t } = await getI18n();
  const { hero, lanes, materials, shield, steps, faq } = t.landing;

  return (
    <>
      <Hero t={hero} />
      <Lanes t={lanes} />
      <MaterialsDemo t={materials} />
      <ShieldDemo t={shield} />
      <RoleSteps t={steps} />
      <Faq t={faq} />
    </>
  );
}
