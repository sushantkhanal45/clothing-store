"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, PageHeader, SingleImage, Tabs, Toggle, useToast } from "@/components/admin/ui";
import { DemoProductsCard } from "../components/demo-products-card";

export function SettingsView() {
  const toast = useToast();
  const [tab, setTab] = useState<"general" | "delivery" | "social" | "account">("general");
  const [pay, setPay] = useState({ cod: true, esewa: true, khalti: true, bank: false });

  return (
    <>
      <PageHeader title="Settings" description="Store details, delivery and account." actions={<Button onClick={() => toast("Settings saved")}>Save changes</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "general", label: "General" }, { id: "delivery", label: "Delivery & payments" }, { id: "social", label: "Social links" }, { id: "account", label: "Account" }]} />

      <div className="grid max-w-3xl gap-6">
        {tab === "general" && (
          <>
            <DemoProductsCard />
            <Card title="Store details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Store name" defaultValue="Clothing Store" />
                <Input label="Order prefix" defaultValue="CS" hint="Order numbers look like CS-1048" />
                <div className="sm:col-span-2"><Input label="Tagline" defaultValue="Everyday fashion, made for Kathmandu." /></div>
              </div>
            </Card>
            <Card title="Logo"><SingleImage aspect="aspect-[3/1]" className="max-w-sm" label="Upload logo" hint="PNG or SVG with transparent background" /></Card>
            <Card title="Contact">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Phone" defaultValue="+977 980-0000000" />
                <Input label="Email" defaultValue="hello@example.com" />
                <Input label="Address" defaultValue="Kathmandu, Nepal" />
                <Input label="Opening hours" defaultValue="Sunday to Friday, 10 am to 7 pm" />
              </div>
            </Card>
          </>
        )}

        {tab === "delivery" && (
          <>
            <Card title="Delivery fees">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Inside Kathmandu Valley (Rs.)" type="number" defaultValue={100} />
                <Input label="Outside the Valley (Rs.)" type="number" defaultValue={200} />
                <Input label="Free delivery over (Rs.)" type="number" defaultValue={3000} hint="Inside the Valley only" />
                <Input label="Delivery time inside Valley" defaultValue="1 to 2 working days" />
                <Input label="Delivery time outside Valley" defaultValue="3 to 5 working days" />
              </div>
            </Card>
            <Card title="Payment methods">
              <div className="grid gap-5">
                <Toggle label="Cash on delivery" checked={pay.cod} onChange={(cod) => setPay((p) => ({ ...p, cod }))} />
                <Toggle label="eSewa" checked={pay.esewa} onChange={(esewa) => setPay((p) => ({ ...p, esewa }))} />
                <Toggle label="Khalti" checked={pay.khalti} onChange={(khalti) => setPay((p) => ({ ...p, khalti }))} />
                <Toggle label="Bank transfer" checked={pay.bank} onChange={(bank) => setPay((p) => ({ ...p, bank }))} />
              </div>
            </Card>
          </>
        )}

        {tab === "social" && (
          <Card title="Social links">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="WhatsApp number" placeholder="+977…" />
              <Input label="Instagram" placeholder="https://instagram.com/…" />
              <Input label="Facebook" placeholder="https://facebook.com/…" />
              <Input label="TikTok" placeholder="https://tiktok.com/@…" />
            </div>
          </Card>
        )}

        {tab === "account" && (
          <>
            <Card title="Your account">
              <div className="grid gap-4 sm:grid-cols-2"><Input label="Name" defaultValue="Store Admin" /><Input label="Email" defaultValue="hello@example.com" /></div>
            </Card>
            <Card title="Change password">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Input label="Current password" type="password" /></div>
                <Input label="New password" type="password" />
                <Input label="Confirm new password" type="password" />
              </div>
              <Button variant="secondary" className="mt-4" onClick={() => toast("Password updated")}>Update password</Button>
            </Card>
            <Card title="Notes for your team"><Textarea label="Internal notes" rows={3} placeholder="Visible to admins only." /></Card>
          </>
        )}
      </div>
    </>
  );
}
