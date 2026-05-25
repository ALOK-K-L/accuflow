// web/app/dashboard/components/LevelManager.tsx
"use client";
import { useState } from "react";

export function LevelManager({ archdioceses, foranes, parishes, substations, pendingRequests, onDelete, onMoveNode, onUpdatePassword, onApproveEdit }: any) {
  const [activeTab, setActiveTab] = useState("DIRECTORY");
  const [search, setSearch] = useState("");
  const [dirSearch, setDirSearch] = useState("");
  const [expandedArch, setExpandedArch] = useState<string | null>(null);
  const [expandedForane, setExpandedForane] = useState<string | null>(null);
  const [expandedParish, setExpandedParish] = useState<string | null>(null);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);

  let currentList = [];
  if (activeTab === "ARCHDIOCESE") currentList = archdioceses || [];
  if (activeTab === "FORANE") currentList = foranes || [];
  if (activeTab === "PARISH") currentList = parishes || [];
  if (activeTab === "SUBSTATION") currentList = substations || [];

  const filteredList = currentList.filter((item: any) => {
    const searchLower = search.toLowerCase();
    return item.name.toLowerCase().includes(searchLower) || (item?.users?.[0]?.email.toLowerCase().includes(searchLower));
  });

  const getForanesForArch = (archId: string) => (foranes || []).filter((f: any) => f.archdioceseId === archId);
  const getParishesForForane = (foraneId: string) => (parishes || []).filter((p: any) => p.foraneId === foraneId);
  const getSubsForParish = (parishId: string) => (substations || []).filter((s: any) => s.parishId === parishId);

  return (
    <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6 h-[800px] flex flex-col">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-zinc-100">Update Levels & Approvals</h3>
        <p className="text-xs text-zinc-400 mt-1">Manage network nodes, authorize edits, or re-route jurisdictions.</p>
      </div>

      <div className="flex gap-2 mb-4 border-b border-zinc-800 pb-4 overflow-x-auto">
        <button onClick={() => { setActiveTab("DIRECTORY"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors flex items-center gap-2 ${activeTab === "DIRECTORY" ? "bg-cyan-600 text-white" : "bg-zinc-950 text-cyan-500 border border-zinc-800 hover:bg-zinc-900"}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
          Hierarchy Explorer
        </button>
        <button onClick={() => { setActiveTab("ARCHDIOCESE"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "ARCHDIOCESE" ? "bg-indigo-600 text-white" : "bg-zinc-950 text-zinc-400 border border-zinc-800 hover:bg-zinc-900"}`}>Archdioceses</button>
        <button onClick={() => { setActiveTab("FORANE"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "FORANE" ? "bg-blue-600 text-white" : "bg-zinc-950 text-zinc-400 border border-zinc-800 hover:bg-zinc-900"}`}>Foranes</button>
        <button onClick={() => { setActiveTab("PARISH"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "PARISH" ? "bg-emerald-600 text-white" : "bg-zinc-950 text-zinc-400 border border-zinc-800 hover:bg-zinc-900"}`}>Parishes</button>
        <button onClick={() => { setActiveTab("SUBSTATION"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${activeTab === "SUBSTATION" ? "bg-purple-600 text-white" : "bg-zinc-950 text-zinc-400 border border-zinc-800 hover:bg-zinc-900"}`}>Substations</button>
        
        <button onClick={() => { setActiveTab("APPROVALS"); setMovingItemId(null); }} className={`px-4 py-2 text-xs font-semibold rounded transition-colors flex items-center gap-2 ${activeTab === "APPROVALS" ? "bg-amber-600 text-white" : "bg-zinc-950 text-zinc-400 border border-zinc-800 hover:bg-zinc-900"}`}>
          Edit Requests
          {pendingRequests && pendingRequests.length > 0 && <span className="bg-red-500 text-white px-1.5 py-0.5 rounded-full text-[9px]">{pendingRequests.length}</span>}
        </button>
      </div>

      {activeTab === "DIRECTORY" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="mb-4">
            <input type="text" placeholder="Search across the entire diocese..." value={dirSearch} onChange={(e) => setDirSearch(e.target.value)} className="w-full bg-cyan-950/20 border border-cyan-900/50 text-sm rounded-lg p-3 text-cyan-100 outline-none focus:border-cyan-500 transition-colors" />
          </div>

          <div className="flex-1 overflow-y-auto pr-2 space-y-3 pb-10">
            {dirSearch.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-cyan-500 mb-3 font-semibold uppercase tracking-wider">Search Results</p>
                {(archdioceses || []).filter((a: any) => a.name.toLowerCase().includes(dirSearch.toLowerCase())).map((arch: any) => (
                   <div key={`s-arch-${arch.id}`} className="p-3 bg-zinc-950 rounded border border-zinc-800"><span className="text-[10px] uppercase font-bold tracking-wider bg-indigo-900/50 border border-indigo-500/30 text-indigo-400 px-2 py-1 rounded mr-3">Archdiocese</span><span className="text-sm font-bold">{arch.name}</span></div>
                ))}
                {(foranes || []).filter((f: any) => f.name.toLowerCase().includes(dirSearch.toLowerCase())).map((forane: any) => {
                   const parentArch = (archdioceses || []).find((a: any) => a.id === forane.archdioceseId);
                   return <div key={`s-for-${forane.id}`} className="p-3 bg-zinc-950 rounded border border-zinc-800"><span className="text-[10px] uppercase font-bold tracking-wider bg-blue-900/50 border border-blue-500/30 text-blue-400 px-2 py-1 rounded mr-3">Forane</span><span className="text-sm font-bold">{forane.name}</span><p className="text-[10px] text-zinc-500 mt-1">Under: {parentArch?.name || "Unknown Arch"}</p></div>
                })}
                {(parishes || []).filter((p: any) => p.name.toLowerCase().includes(dirSearch.toLowerCase())).map((parish: any) => {
                   const parentForane = (foranes || []).find((f: any) => f.id === parish.foraneId);
                   return <div key={`s-par-${parish.id}`} className="p-3 bg-zinc-950 rounded border border-zinc-800"><span className="text-[10px] uppercase font-bold tracking-wider bg-emerald-900/50 border border-emerald-500/30 text-emerald-400 px-2 py-1 rounded mr-3">Parish</span><span className="text-sm font-bold">{parish.name}</span><p className="text-[10px] text-zinc-500 mt-1">Under: {parentForane?.name || "Unknown Forane"}</p></div>
                })}
                {(substations || []).filter((s: any) => s.name.toLowerCase().includes(dirSearch.toLowerCase())).map((sub: any) => {
                   const parentParish = (parishes || []).find((p: any) => p.id === sub.parishId);
                   return <div key={`s-sub-${sub.id}`} className="p-3 bg-zinc-950 rounded border border-zinc-800"><span className="text-[10px] uppercase font-bold tracking-wider bg-purple-900/50 border border-purple-500/30 text-purple-400 px-2 py-1 rounded mr-3">Substation</span><span className="text-sm font-bold">{sub.name}</span><p className="text-[10px] text-zinc-500 mt-1">Under: {parentParish?.name || "Unknown Parish"}</p></div>
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {(archdioceses || []).map((arch: any) => {
                  const archForanes = getForanesForArch(arch.id);
                  const isArchExpanded = expandedArch === arch.id;

                  return (
                    <div key={arch.id} className="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-950/50">
                      <div onClick={() => setExpandedArch(isArchExpanded ? null : arch.id)} className="p-4 flex justify-between items-center cursor-pointer hover:bg-zinc-900 transition-colors">
                        <div className="flex items-center">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-indigo-400 border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 rounded mr-3">Archdiocese</span>
                          <span className="font-bold text-zinc-200">{arch.name}</span>
                        </div>
                        <span className="text-[10px] font-medium bg-zinc-800 text-zinc-300 px-2 py-1 rounded-full">{archForanes.length} Foranes</span>
                      </div>

                      {isArchExpanded && (
                        <div className="bg-zinc-950 border-t border-zinc-800/50">
                          {archForanes.map((forane: any) => {
                            const foraneParishes = getParishesForForane(forane.id);
                            const isForaneExpanded = expandedForane === forane.id;

                            return (
                              <div key={forane.id} className="border-b border-zinc-800/30 last:border-0 pl-4 lg:pl-6">
                                <div onClick={() => setExpandedForane(isForaneExpanded ? null : forane.id)} className="p-3 flex justify-between items-center cursor-pointer hover:bg-zinc-900/50 transition-colors border-l-2 border-zinc-800">
                                  <div className="flex items-center ml-2">
                                    <span className="text-[9px] uppercase tracking-widest font-bold text-blue-400 border border-blue-500/30 bg-blue-500/10 px-2 py-1 rounded mr-3">Forane</span>
                                    <span className="text-sm font-semibold text-zinc-300">{forane.name}</span>
                                  </div>
                                  <span className="text-[10px] text-zinc-500">{foraneParishes.length} Parishes</span>
                                </div>

                                {isForaneExpanded && (
                                  <div className="pl-6 border-l-2 border-zinc-800/50 ml-0.5">
                                    {foraneParishes.map((parish: any) => {
                                      const parishSubs = getSubsForParish(parish.id);
                                      const isParishExpanded = expandedParish === parish.id;

                                      return (
                                        <div key={parish.id} className="border-b border-zinc-800/20 last:border-0">
                                          <div onClick={() => setExpandedParish(isParishExpanded ? null : parish.id)} className="p-3 flex justify-between items-center cursor-pointer hover:bg-zinc-900/30 transition-colors">
                                            <div className="flex items-center ml-2">
                                              <span className="text-[8px] uppercase tracking-widest font-bold text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded mr-3">Parish</span>
                                              <span className="text-sm text-zinc-400">{parish.name}</span>
                                            </div>
                                            {parishSubs.length > 0 && <span className="text-[9px] text-emerald-600/70 border border-emerald-900/30 px-1.5 rounded">{parishSubs.length} Subs</span>}
                                          </div>

                                          {isParishExpanded && parishSubs.length > 0 && (
                                            <div className="pl-6 pb-2 border-l border-zinc-800/30 ml-1.5 space-y-1">
                                              {parishSubs.map((sub: any) => (
                                                <div key={sub.id} className="p-2 flex items-center">
                                                  <span className="text-[8px] uppercase tracking-widest font-bold text-purple-400 border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 rounded mr-3">Substation</span>
                                                  <span className="text-xs text-zinc-500">{sub.name}</span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                    {foraneParishes.length === 0 && <div className="p-3 text-xs text-zinc-600 italic">No parishes assigned.</div>}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {archForanes.length === 0 && <div className="p-4 text-sm text-zinc-500 italic pl-8 border-l-2 border-zinc-800">No foranes assigned yet.</div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- NEW: BANK AND LEDGER APPROVALS --- */}
      {activeTab === "APPROVALS" && (
        <div className="flex-1 overflow-y-auto space-y-3 pr-2">
          {pendingRequests && pendingRequests.map((req: any) => (
            <div key={req.id} className="bg-amber-950/20 border border-amber-900/40 p-4 rounded-lg flex justify-between items-center">
              <div>
                <p className="text-sm font-bold text-amber-500">
                  {req.source} <span className="text-zinc-400 font-normal">requests unlock for</span> {req.reqType === 'BANK_STATEMENT' ? 'Bank Statement' : `Voucher ${req.voucherNumber || "N/A"}`}
                </p>
                <p className="text-xs text-zinc-300 mt-1"><span className="text-zinc-500">Reason:</span> "{req.editReason}"</p>
                <p className="text-[10px] text-zinc-500 mt-1">Recorded Date: {new Date(req.date).toLocaleDateString()}</p>
              </div>
              <form action={onApproveEdit}>
                <input type="hidden" name="id" value={req.id} />
                <input type="hidden" name="reqType" value={req.reqType} />
                <button type="submit" className="text-xs font-bold bg-amber-500 text-black px-4 py-2 rounded hover:bg-amber-400 transition-colors">
                  Approve & Unlock
                </button>
              </form>
            </div>
          ))}
          {(!pendingRequests || pendingRequests.length === 0) && <div className="text-center py-10 text-zinc-600 text-sm">No pending edit requests.</div>}
        </div>
      )}

      {["ARCHDIOCESE", "FORANE", "PARISH", "SUBSTATION"].includes(activeTab) && (
        <>
          <div className="mb-6">
            <input type="text" placeholder="Search by name or login email..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 text-sm rounded-lg p-3 text-white outline-none focus:border-zinc-500 transition-colors" />
          </div>
          <div className="flex-1 overflow-y-auto pr-2 space-y-3 pb-10">
            {filteredList.map((item: any) => {
              const isMoving = movingItemId === item.id;
              let parentOptions = [];
              let parentLabel = "";
              if (activeTab === "FORANE") { parentOptions = archdioceses || []; parentLabel = "Archdiocese"; }
              else if (activeTab === "PARISH") { parentOptions = foranes || []; parentLabel = "Forane"; }
              else if (activeTab === "SUBSTATION") { parentOptions = parishes || []; parentLabel = "Parish"; }

              return (
                <div key={item.id} className="bg-zinc-950/50 border border-zinc-800/60 p-4 rounded-lg flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 hover:bg-zinc-900/40 transition-colors">
                  <div className="flex-1">
                    <p className="font-bold text-zinc-200">{item.name}</p>
                    {item.users && item.users[0] ? <p className="text-xs text-zinc-500 mt-1">Admin: <span className="text-zinc-300">{item.users[0].name}</span> • {item.users[0].email}</p> : <p className="text-xs text-red-400 mt-1">No login account assigned.</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    {isMoving ? (
                      <form action={(formData) => { onMoveNode(formData); setMovingItemId(null); }} className="flex items-center gap-2 bg-blue-950/30 p-2 rounded border border-blue-900/50">
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="tier" value={activeTab} />
                        <select name="newParentId" required className="bg-zinc-950 border border-zinc-800 text-xs rounded px-2 py-1.5 outline-none text-white w-48 focus:border-blue-500">
                           <option value="">Select New {parentLabel}...</option>
                           {parentOptions.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                        <button type="submit" className="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-500 transition-colors">Confirm</button>
                        <button type="button" onClick={() => setMovingItemId(null)} className="text-xs font-medium text-zinc-400 hover:text-white px-2">Cancel</button>
                      </form>
                    ) : (
                      <>
                        {item.users && item.users[0] && (
                          <form action={onUpdatePassword} className="flex items-center gap-2 mr-2 border-r border-zinc-800 pr-4">
                            <input type="hidden" name="userId" value={item.users[0].id} />
                            <input name="newPassword" type="password" required placeholder="New password" className="bg-zinc-900 border border-zinc-800 text-xs rounded px-2 py-1.5 w-32 outline-none focus:border-zinc-500 transition-colors" />
                            <button type="submit" className="text-xs font-medium bg-zinc-800 text-zinc-300 border border-zinc-700 px-3 py-1.5 rounded hover:bg-zinc-700 transition-colors">Update</button>
                          </form>
                        )}
                        {activeTab !== "ARCHDIOCESE" && (
                          <button onClick={() => setMovingItemId(item.id)} className="text-xs font-medium bg-blue-950/30 text-blue-400 border border-blue-900/40 px-3 py-1.5 rounded hover:bg-blue-900/40 transition-colors">Change Parent</button>
                        )}
                        <form action={onDelete} onSubmit={(e) => {
                            if (!window.confirm(`DANGER!\n\nAre you sure you want to completely delete "${item.name}"?\n\nThis will permanently erase the entity and destroy its login accounts. This cannot be undone.\n\nClick OK to confirm.`)) { e.preventDefault(); }
                          }}>
                          <input type="hidden" name="id" value={item.id} />
                          <input type="hidden" name="tier" value={activeTab} />
                          <button type="submit" className="text-xs font-bold bg-red-950/50 text-red-400 border border-red-900/60 px-3 py-1.5 rounded hover:bg-red-900 transition-colors">Remove</button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredList.length === 0 && <div className="text-center py-10 text-zinc-600 text-sm">No matching records found.</div>}
          </div>
        </>
      )}
    </div>
  );
}