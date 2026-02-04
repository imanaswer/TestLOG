"use client";
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { API_URL } from '../config'; 

export default function Transactions() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState('CR');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [partyName, setPartyName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedJob, setSelectedJob] = useState<number | null>(null);

  // Party management
  const [parties, setParties] = useState<any[]>([]);
  const [selectedParty, setSelectedParty] = useState<number | null>(null);
  const [partyInput, setPartyInput] = useState('');

  const [jobs, setJobs] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        window.location.href = '/login';
        return;
      }
      try {
        const config = { headers: { Authorization: `Token ${token}` } };
        const [jobsRes, histRes, partiesRes] = await Promise.all([
          axios.get(`${API_URL}/api/jobs/`, config),
          axios.get(`${API_URL}/api/transactions/`, config),
          axios.get(`${API_URL}/api/parties/`, config)
        ]);
        setJobs(jobsRes.data);
        setHistory(histRes.data);
        setParties(partiesRes.data);
      } catch (error) {
        console.error(error);
      }
    };
    init();
  }, []);

  const handleSubmit = async () => {
    if (!amount || !partyInput.trim()) {
      alert("Please enter Amount and Party Name");
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Token ${token}` } };

    try {
      let partyId = selectedParty;

      // ✅ Auto-create party if new name entered
      if (!selectedParty && partyInput.trim()) {
        try {
          const partyRes = await axios.post(
            `${API_URL}/api/parties/`,
            { name: partyInput.trim() },
            config
          );
          partyId = partyRes.data.id;
          // Add to local parties list
          setParties([...parties, partyRes.data]);
        } catch (error: any) {
          // If party already exists (unique constraint), try to find it
          if (error.response?.status === 400) {
            const existingParty = parties.find(p => p.name.toLowerCase() === partyInput.trim().toLowerCase());
            if (existingParty) {
              partyId = existingParty.id;
            }
          }
        }
      }

      // ✅ Build payload safely
      const payload: any = {
        trans_type: activeTab,
        amount: parseFloat(amount),
        date,
        party_name: partyInput.trim(), // Keep for backward compatibility
        description,
      };

      // ✅ Link to party if available
      if (partyId) {
        payload.party = partyId;
      }

      // ✅ Only include job if selected
      if (selectedJob !== null) {
        payload.job = selectedJob;
      }

      const res = await axios.post(
        `${API_URL}/api/transactions/`,
        payload,
        config
      );

      setHistory([res.data, ...history]);
      setAmount('');
      setPartyInput('');
      setSelectedParty(null);
      setDescription('');
      setSelectedJob(null);

      alert("Success!");
    } catch (error) {
      console.error(error);
      alert("Failed to save transaction.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete?")) return;
    try {
      await axios.delete(
        `${API_URL}/api/transactions/${id}/`,
        { headers: { Authorization: `Token ${localStorage.getItem('token')}` } }
      );
      setHistory(history.filter(t => t.id !== id));
    } catch {
      alert("Failed");
    }
  };

  const tabClass = (tab: string) =>
    `flex-1 py-3 text-xs font-bold uppercase transition rounded-lg ${
      activeTab === tab
        ? 'bg-white text-slate-900 shadow-sm'
        : 'text-slate-500 hover:text-slate-700'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 p-6 flex justify-center font-sans">
      <button
        onClick={() => router.push('/')}
        className="fixed top-6 right-6 bg-white text-slate-700 hover:text-blue-600 p-3 rounded-full shadow-lg border border-slate-200 z-50"
      >
        ✕
      </button>

      <div className="w-full max-w-3xl space-y-8">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Record Transaction</h1>
          <p className="text-slate-500 text-sm">Add a new financial entry.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-2 flex bg-slate-100/50">
          {['CR', 'CP', 'BR', 'BP'].map(t => (
            <button key={t} onClick={() => setActiveTab(t)} className={tabClass(t)}>
              {t === 'CR' ? 'Cash Rec.' : t === 'CP' ? 'Cash Pay' : t === 'BR' ? 'Bank Rec.' : 'Bank Pay'}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Amount (OMR)</label>
              <input
                type="number"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                className="w-full p-3 text-xl font-black text-slate-900 bg-slate-50 rounded-lg border"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-3 font-bold text-slate-900 bg-slate-50 rounded-lg border"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                Link Job (Optional)
              </label>
              <select
                value={selectedJob ?? ''}
                onChange={e =>
                  setSelectedJob(e.target.value === '' ? null : Number(e.target.value))
                }
                className="w-full p-3 font-bold text-slate-900 bg-slate-50 rounded-lg border"
              >
                <option value="">-- General Transaction --</option>
                {jobs.map(job => (
                  <option key={job.id} value={job.id}>
                    Job #{job.id} - {job.client?.name || job.client_details?.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                {['CR', 'BR'].includes(activeTab) ? 'Received From' : 'Paid To'}
              </label>
              
              {/* Dropdown for existing parties */}
              <select
                value={selectedParty ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') {
                    setSelectedParty(null);
                    setPartyInput('');
                  } else {
                    const party = parties.find(p => p.id === Number(val));
                    if (party) {
                      setSelectedParty(Number(val));
                      setPartyInput(party.name);
                    }
                  }
                }}
                className="w-full p-3 font-bold text-slate-900 bg-slate-50 rounded-lg border border-slate-300 mb-2"
              >
                <option value="">-- Select Existing Party --</option>
                {parties.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>

              {/* Input for new party name */}
              <input
                type="text"
                placeholder="Or type new party name"
                value={partyInput}
                onChange={(e) => {
                  setPartyInput(e.target.value);
                  // Clear selection when user starts typing manually
                  if (selectedParty) {
                    setSelectedParty(null);
                  }
                }}
                className="w-full p-3 font-bold text-slate-900 bg-slate-50 rounded-lg border border-slate-300"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full p-3 font-bold text-slate-900 bg-slate-50 rounded-lg border"
              />
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full py-4 rounded-xl bg-slate-900 text-white font-bold"
          >
            {loading ? 'Saving...' : 'Confirm Transaction'}
          </button>
        </div>
      </div>
    </div>
  );
}
