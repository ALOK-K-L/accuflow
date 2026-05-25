// web/app/dashboard/components/AdminConsole.tsx
import { ThemeToggle } from "./ThemeToggle";
import { signOut } from "../../../auth";
import { PrismaClient, Role } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

import { LevelManager } from "./LevelManager"; 

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

export async function AdminConsole({ session }: { session: any }) {
  const allArchdiocesesFlat = await prisma.archdiocese.findMany({ include: { users: true } });
  const allForanes = await prisma.forane.findMany({ include: { users: true } });
  const allParishesFlat = await prisma.parish.findMany({ include: { users: true } });
  const allSubstationsFlat = await prisma.substation.findMany({ include: { users: true } });

  // 1. Fetch ALL Edit Requests (Ledgers AND Bank Statements)
  const pendingIncomes = await prisma.income.findMany({ where: { status: 'EDIT_REQUESTED' }, include: { parish: true, substation: true } });
  const pendingExpenses = await prisma.expense.findMany({ where: { status: 'EDIT_REQUESTED' }, include: { parish: true, substation: true } });
  const pendingBankStatements = await prisma.bankStatement.findMany({ where: { status: 'EDIT_REQUESTED' }, include: { parish: true, substation: true } });
  
  const requestMap = new Map();
  
  // Map Ledger Requests
  [...pendingIncomes, ...pendingExpenses].forEach(item => {
    if (!requestMap.has(item.groupId)) {
      requestMap.set(item.groupId, { 
        id: item.groupId, 
        reqType: 'LEDGER',
        source: item.parish?.name || item.substation?.name, 
        voucherNumber: item.voucherNumber, 
        editReason: item.editReason, 
        date: item.date 
      });
    }
  });

  // Map Bank Statement Requests
  pendingBankStatements.forEach(item => {
    requestMap.set(item.id, {
      id: item.id,
      reqType: 'BANK_STATEMENT',
      source: item.parish?.name || item.substation?.name,
      voucherNumber: 'Bank Statement',
      editReason: item.editReason,
      date: item.date
    });
  });

  const pendingRequests = Array.from(requestMap.values());

  async function handleProvisionNode(formData: FormData) {
    "use server";
    const tier = formData.get("tier") as string;
    const entityName = formData.get("entityName") as string;
    const address = formData.get("address") as string;
    
    const parentArchdioceseId = formData.get("parentArchdioceseId") as string;
    const parentForaneId = formData.get("parentForaneId") as string;
    const parentParishId = formData.get("parentParishId") as string;
    
    const repName = formData.get("repName") as string;
    const loginEmail = formData.get("loginEmail") as string;
    const rawPassword = formData.get("password") as string;

    let hashedPassword = null;
    if (rawPassword) {
      hashedPassword = await bcrypt.hash(rawPassword, 10);
    }

    if (tier === "ARCHDIOCESE") {
      const newArch = await prisma.archdiocese.create({ data: { name: entityName } });
      if (loginEmail && hashedPassword) {
        await prisma.user.create({ data: { name: repName || "Archdiocese Rep", email: loginEmail, passwordHash: hashedPassword, role: Role.ARCHDIOCESE_ADMIN, archdioceseId: newArch.id } });
      }
    } else if (tier === "FORANE") {
      const archId = parentArchdioceseId || (await prisma.archdiocese.findFirst())?.id;
      if (!archId) throw new Error("You must create an Archdiocese before creating a Forane.");
      const newForane = await prisma.forane.create({ data: { name: entityName, archdioceseId: archId } });
      if (loginEmail && hashedPassword) {
        await prisma.user.create({ data: { name: repName || "Forane Rep", email: loginEmail, passwordHash: hashedPassword, role: Role.FORANE_ADMIN, foraneId: newForane.id } });
      }
    } else if (tier === "PARISH" && parentForaneId) {
      const newParish = await prisma.parish.create({ data: { name: entityName, address: address || null, foraneId: parentForaneId } });
      if (loginEmail && hashedPassword) {
        await prisma.user.create({ data: { name: repName || "Parish Rep", email: loginEmail, passwordHash: hashedPassword, role: Role.PARISH_ADMIN, parishId: newParish.id } });
      }
    } else if (tier === "SUBSTATION" && parentParishId) {
      const newSubstation = await prisma.substation.create({ data: { name: entityName, parishId: parentParishId } });
      if (loginEmail && hashedPassword) {
        await prisma.user.create({ data: { name: repName || "Substation Rep", email: loginEmail, passwordHash: hashedPassword, role: Role.SUBSTATION_ADMIN, substationId: newSubstation.id } });
      }
    }
    revalidatePath("/dashboard");
  }

  async function handleDeleteNode(formData: FormData) {
    "use server";
    const id = formData.get("id") as string;
    const tier = formData.get("tier") as string;

    if (tier === "ARCHDIOCESE") {
      await prisma.user.deleteMany({ where: { archdioceseId: id } });
      await prisma.archdiocese.delete({ where: { id } });
    } else if (tier === "FORANE") {
      await prisma.user.deleteMany({ where: { foraneId: id } });
      await prisma.forane.delete({ where: { id } });
    } else if (tier === "PARISH") {
      await prisma.user.deleteMany({ where: { parishId: id } });
      await prisma.parish.delete({ where: { id } });
    } else if (tier === "SUBSTATION") {
      await prisma.user.deleteMany({ where: { substationId: id } });
      await prisma.substation.delete({ where: { id } });
    }
    revalidatePath("/dashboard");
  }

  async function handleMoveNode(formData: FormData) {
    "use server";
    const id = formData.get("id") as string;
    const tier = formData.get("tier") as string;
    const newParentId = formData.get("newParentId") as string;

    if (!id || !tier || !newParentId) return;

    if (tier === "FORANE") {
      await prisma.forane.update({ where: { id }, data: { archdioceseId: newParentId } });
    } else if (tier === "PARISH") {
      await prisma.parish.update({ where: { id }, data: { foraneId: newParentId } });
    } else if (tier === "SUBSTATION") {
      await prisma.substation.update({ where: { id }, data: { parishId: newParentId } });
    }
    revalidatePath("/dashboard");
  }

  async function handleUpdatePassword(formData: FormData) {
    "use server";
    const userId = formData.get("userId") as string;
    const newPassword = formData.get("newPassword") as string;
    if (userId && newPassword) {
      const updatedHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({ where: { id: userId }, data: { passwordHash: updatedHash } });
    }
    revalidatePath("/dashboard");
  }

  // --- NEW: SMART APPROVAL ENGINE FOR BOTH LEDGERS & BANK STATEMENTS ---
  async function handleApproveEdit(formData: FormData) {
    "use server";
    const id = formData.get("id") as string;
    const reqType = formData.get("reqType") as string;

    if (reqType === "LEDGER") {
      await prisma.income.updateMany({ where: { groupId: id }, data: { status: "DRAFT", editReason: null } });
      await prisma.expense.updateMany({ where: { groupId: id }, data: { status: "DRAFT", editReason: null } });
    } else if (reqType === "BANK_STATEMENT") {
      await prisma.bankStatement.update({ where: { id }, data: { status: "DRAFT", editReason: null } });
    }
    revalidatePath("/dashboard");
  }

  return (
    <div className="min-h-screen bg-zinc-950 p-8 text-zinc-100 font-sans selection:bg-emerald-500/30">
      <div className="mx-auto max-w-[1400px]">
        
        <header className="mb-12 border-b border-zinc-800 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-50 dark:text-zinc-50">AccuFlow Console</h1>
            <p className="mt-1 text-sm text-zinc-400">Master Governance Terminal • Privileged Authorization Active</p>
          </div>
          <div className="flex items-center">
            <ThemeToggle />
            <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
              <button type="submit" className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors">Sign Out</button>
            </form>
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-3">
          
          <div className="lg:col-span-1 space-y-8">
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-6 space-y-6 h-[800px] overflow-y-auto">
              <div className="border-b border-zinc-800 pb-4">
                <h3 className="text-lg font-bold text-zinc-100">Create New Level</h3>
                <p className="text-xs text-zinc-400 mt-1">Add a new Archdiocese, Forane, Parish, or Substation.</p>
              </div>

              <form action={handleProvisionNode} className="space-y-5">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-medium text-emerald-400 mb-1 uppercase">Select Level Type *</label>
                    <select name="tier" required className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white">
                      <option value="ARCHDIOCESE">Archdiocese (Top Level)</option>
                      <option value="FORANE">Forane District</option>
                      <option value="PARISH">Local Parish</option>
                      <option value="SUBSTATION">Substation / Chapel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1 uppercase">Entity Name *</label>
                    <input name="entityName" type="text" required placeholder="e.g., Archdiocese of Trivandrum" className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1 uppercase">Location (Optional)</label>
                    <input name="address" type="text" placeholder="e.g., Main Street, City" className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white"/>
                  </div>
                  
                  <div className="grid grid-cols-1 gap-3 border-t border-zinc-800/60 pt-4">
                    <div>
                      <label className="block text-[10px] text-zinc-500 mb-1">Parent Arch (If Forane)</label>
                      <select name="parentArchdioceseId" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white">
                        <option value="">-- Select --</option>
                        {allArchdiocesesFlat.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Parent Forane (If Parish)</label>
                        <select name="parentForaneId" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white">
                          <option value="">-- Select --</option>
                          {allForanes.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-500 mb-1">Parent Parish (If Sub)</label>
                        <select name="parentParishId" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white">
                          <option value="">-- Select --</option>
                          {allParishesFlat.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800/60 bg-zinc-950/30 p-3 rounded-lg border border-dashed border-zinc-700">
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-blue-400">Create Level Login (Optional)</h4>
                  <p className="text-[9px] text-zinc-500 pb-2">Set up the email and password that the user will use to log into this level.</p>
                  <div>
                    <input name="repName" type="text" placeholder="Representative Name" className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white mb-3"/>
                    <input name="loginEmail" type="email" placeholder="Login Email" className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white mb-3"/>
                    <input name="password" type="password" placeholder="Initial Password" className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded p-2 text-white"/>
                  </div>
                </div>

                <button type="submit" className="w-full bg-zinc-100 text-black font-semibold text-sm rounded py-3 hover:bg-zinc-200 transition-colors uppercase tracking-wider">
                  Create Hierarchy Level
                </button>
              </form>
            </section>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <LevelManager 
              archdioceses={allArchdiocesesFlat} 
              foranes={allForanes} 
              parishes={allParishesFlat} 
              substations={allSubstationsFlat} 
              pendingRequests={pendingRequests} 
              onDelete={handleDeleteNode} 
              onMoveNode={handleMoveNode} 
              onUpdatePassword={handleUpdatePassword} 
              onApproveEdit={handleApproveEdit} 
            />
          </div>

        </div>
      </div>
    </div>
  );
}