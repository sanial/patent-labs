/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import {
  browserLocalPersistence,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  User,
  type AuthError,
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { Search, Shield, ShieldOff, Zap, FileText, BarChart3, History, LogIn, LogOut, Loader2, ChevronRight, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Diagram } from './components/Diagram';
import { synthesizePatent, comparePatents, searchPatentsWithAI } from './lib/gemini';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedPatents, setSelectedPatents] = useState<string[]>([]);
  const [diagramCode, setDiagramCode] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [activeSearchId, setActiveSearchId] = useState<string | null>(null);

  const isLocalhost = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const getAuthErrorMessage = (error: AuthError) => {
    switch (error.code) {
      case 'auth/popup-blocked':
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'The Google popup was blocked or closed. Retrying with a redirect flow usually fixes this locally.';
      case 'auth/unauthorized-domain':
        return 'This local URL is not authorized in Firebase Auth. Add localhost to Firebase Authentication > Settings > Authorized domains.';
      case 'auth/operation-not-allowed':
        return 'Google sign-in is not enabled for this Firebase project. Enable the Google provider in Firebase Authentication.';
      case 'auth/network-request-failed':
        return 'The sign-in request could not reach Firebase. Check your network connection and retry.';
      default:
        return error.message || 'Google sign-in failed.';
    }
  };

  useEffect(() => {
    getRedirectResult(auth)
      .then(() => {
        setAuthError(null);
      })
      .catch((error: AuthError) => {
        console.error('Redirect login error:', error);
        setAuthError(getAuthErrorMessage(error));
      })
      .finally(() => {
        setIsSigningIn(false);
      });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Load user settings
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setPrivacyMode(userDoc.data().privacyMode || false);
        } else {
          await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            privacyMode: false,
            createdAt: serverTimestamp(),
          });
        }

        // Load history
        const q = query(
          collection(db, 'searches'),
          where('userId', '==', user.uid)
        );
        const unsubHistory = onSnapshot(q, (snapshot) => {
          const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          items.sort((a: any, b: any) => {
            const aTime = a.timestamp?.toDate ? a.timestamp.toDate().getTime() : 0;
            const bTime = b.timestamp?.toDate ? b.timestamp.toDate().getTime() : 0;
            return bTime - aTime;
          });
          setHistory(items);
        }, (error) => {
          console.error('History load error:', error);
        });
        setLoading(false);
        return () => unsubHistory();
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, provider);
    } catch (error) {
      const authFailure = error as AuthError;
      console.error("Login error:", authFailure);

      if (authFailure.code === 'auth/popup-blocked' || authFailure.code === 'auth/popup-closed-by-user' || authFailure.code === 'auth/cancelled-popup-request') {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          const redirectFailure = redirectError as AuthError;
          console.error('Redirect fallback error:', redirectFailure);
          setAuthError(getAuthErrorMessage(redirectFailure));
        }
      } else {
        setAuthError(getAuthErrorMessage(authFailure));
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = () => auth.signOut();

  const togglePrivacy = async () => {
    const newMode = !privacyMode;
    setPrivacyMode(newMode);
    if (user) {
      await setDoc(doc(db, 'users', user.uid), { privacyMode: newMode }, { merge: true });
    }
  };

  const handleSearch = async (e: React.FormEvent, useAI: boolean = false) => {
    e.preventDefault();
    const queryText = searchQuery.trim();
    if (!queryText || isSearching) return;

    const mockResults = [
      { id: 'US1234567', title: 'Neural Network for Banana Ripeness Detection', abstract: 'A system for detecting ripeness using multimodal sensors...' },
      { id: 'US7654321', title: 'Autonomous Fruit Harvesting Robot', abstract: 'A robotic arm equipped with computer vision for selective harvesting...' },
      { id: 'US9999999', title: 'Blockchain-based Supply Chain for Tropical Fruits', abstract: 'Decentralized ledger for tracking banana origin and quality...' }
    ];

    let results: any[] = [];

    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);
    setSelectedPatents([]);
    setDiagramCode(null);
    setActiveSearchId(null);
    try {
      if (useAI) {
        console.log('Using AI Search...');
        const aiResults = await searchPatentsWithAI(queryText);
        if (aiResults.length > 0) {
          results = aiResults;
        } else {
          results = mockResults;
          setSearchError('AI search returned no live results, so sample results are being shown.');
        }
      } else {
        const response = await fetch('/api/patent-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: queryText }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Search failed');
        }

        const rawResults = data.results || data.items || data.documents || data.patentTrials || [];

        results = rawResults.map((p: any) => ({
          ...p,
          id: String(p.id || p.documentNumber || p.patentNumber || '').replace(/,/g, '')
        }));

        if (results.length === 0) {
          console.log('API returned no results, trying AI Search fallback...');
          try {
            const aiResults = await searchPatentsWithAI(queryText);
            results = aiResults.length > 0 ? aiResults.map((p: any) => ({
              ...p,
              id: String(p.id).replace(/,/g, '')
            })) : mockResults;

            if (aiResults.length === 0) {
              setSearchError('Neither the USPTO proxy nor AI search returned live results, so sample results are being shown.');
            }
          } catch (fallbackError) {
            console.error('AI fallback error:', fallbackError);
            results = mockResults;
            setSearchError('The USPTO proxy returned no results and Gemini fallback is unavailable. Add GEMINI_API_KEY to .env.local for live AI results.');
          }
        }
      }
    } catch (error) {
      console.error('Search error:', error);
      results = mockResults;
      const message = error instanceof Error ? error.message : 'Search failed.';
      setSearchError(`${message} Showing sample results instead.`);
    } finally {
      setSearchResults(results);

      if (user && results.length > 0) {
        try {
          const searchDocRef = doc(collection(db, 'searches'));
          await setDoc(searchDocRef, {
            userId: user.uid,
            query: queryText,
            results: results.slice(0, 5),
            patentIds: [],
            mermaidCode: null,
            privacyMode,
            timestamp: serverTimestamp(),
          });
          setActiveSearchId(searchDocRef.id);
        } catch (historyError) {
          console.error('History save error:', historyError);
        }
      }

      setIsSearching(false);
    }
  };

  const handleSynthesize = async () => {
    if (selectedPatents.length === 0) return;
    setIsSynthesizing(true);
    try {
      let code = "";
      if (selectedPatents.length === 1) {
        const patent = searchResults.find(p => p.id === selectedPatents[0]);
        code = await synthesizePatent(patent.abstract, privacyMode);
      } else {
        const abstracts = selectedPatents.map(id => {
          const p = searchResults.find(res => res.id === id);
          return `Patent ${id}: ${p.abstract}`;
        });
        code = await comparePatents(abstracts, privacyMode);
      }
      
      // Clean up mermaid code block markers
      const cleanCode = code?.replace(/```mermaid\n?|```/g, '').trim() || '';
      setDiagramCode(cleanCode);

      if (user) {
        const historyPayload = {
          userId: user.uid,
          query: searchQuery.trim(),
          results: searchResults.slice(0, 5),
          patentIds: selectedPatents,
          mermaidCode: cleanCode,
          privacyMode,
          timestamp: serverTimestamp(),
        };

        try {
          if (activeSearchId) {
            await setDoc(doc(db, 'searches', activeSearchId), historyPayload, { merge: true });
          } else {
            const searchDocRef = doc(collection(db, 'searches'));
            await setDoc(searchDocRef, historyPayload);
            setActiveSearchId(searchDocRef.id);
          }
        } catch (historyUpdateError) {
          console.warn('Search history update was blocked; creating a new saved entry instead.', historyUpdateError);
          const fallbackSearchDocRef = doc(collection(db, 'searches'));
          await setDoc(fallbackSearchDocRef, historyPayload);
          setActiveSearchId(fallbackSearchDocRef.id);
        }

        await setDoc(doc(collection(db, 'diagrams')), {
          userId: user.uid,
          patentIds: selectedPatents,
          mermaidCode: cleanCode,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      console.error("Synthesis error:", error);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const togglePatentSelection = (id: string) => {
    setSelectedPatents(prev => 
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const restoreHistoryItem = (item: any) => {
    setSearchQuery(item.query || '');
    setSearchResults(Array.isArray(item.results) ? item.results : []);
    setSelectedPatents(Array.isArray(item.patentIds) ? item.patentIds : []);
    setDiagramCode(item.mermaidCode || null);
    setSearchError(null);
    setActiveSearchId(item.id);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="flex justify-center">
            <div className="p-4 bg-blue-500/10 rounded-3xl border border-blue-500/20">
              <Layers className="w-16 h-16 text-blue-400" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-bold tracking-tight">PatentSynth AI</h1>
            <p className="text-slate-400 text-lg">
              Synthesize complex patent documents into interactive technical diagrams.
            </p>
          </div>
          <button
            onClick={handleLogin}
            disabled={isSigningIn || loading}
            className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-semibold flex items-center justify-center gap-3 transition-all shadow-lg shadow-blue-900/20"
          >
            {isSigningIn || loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
          {authError && (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-left text-sm text-amber-100">
              <p className="font-medium text-amber-50">Google sign-in failed</p>
              <p className="mt-1">{authError}</p>
              {isLocalhost && (
                <p className="mt-2 text-amber-200">
                  Local fix: in the Firebase console for this project, open Authentication, then Settings, then add localhost to Authorized domains if it is missing.
                </p>
              )}
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-bottom border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-8 h-8 text-blue-600" />
            <span className="font-bold text-xl tracking-tight">PatentSynth</span>
          </div>
          
          <div className="flex items-center gap-4">
            <button
              onClick={togglePrivacy}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
                privacyMode 
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              )}
            >
              {privacyMode ? <Shield className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
              {privacyMode ? "Privacy Mode (Gemma)" : "Public Mode (Gemini)"}
            </button>
            <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Search & Results */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-500" />
              USPTO Search
            </h2>
            <form onSubmit={handleSearch} className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patents (e.g. 'neural network')"
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                {isSearching && (
                  <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 animate-spin" />
                )}
              </div>
              <div className="flex gap-2">
                <button 
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="flex-1 py-3 bg-slate-900 text-white rounded-2xl font-semibold hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  {isSearching ? "Searching..." : "Search"}
                </button>
                <button 
                  type="button"
                  onClick={(e) => handleSearch(e, true)}
                  disabled={isSearching || !searchQuery.trim()}
                  className="flex-1 py-3 bg-blue-600 text-white rounded-2xl font-semibold hover:bg-blue-500 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  AI Search
                </button>
              </div>
              {searchError && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {searchError}
                </div>
              )}
            </form>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-bottom border-slate-100 flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-500" />
                Results
              </h2>
              {selectedPatents.length > 0 && (
                <button
                  onClick={handleSynthesize}
                  disabled={isSynthesizing}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-full hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition-all"
                >
                  {isSynthesizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  Synthesize ({selectedPatents.length})
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
              {searchResults.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>Search for patents to begin</p>
                </div>
              ) : (
                searchResults.map((patent) => (
                  <div 
                    key={patent.id}
                    onClick={() => togglePatentSelection(patent.id)}
                    className={cn(
                      "p-4 cursor-pointer transition-colors hover:bg-slate-50",
                      selectedPatents.includes(patent.id) && "bg-blue-50/50"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "mt-1 w-5 h-5 rounded border flex items-center justify-center transition-all",
                        selectedPatents.includes(patent.id) ? "bg-blue-600 border-blue-600" : "border-slate-300"
                      )}>
                        {selectedPatents.includes(patent.id) && <div className="w-2 h-2 bg-white rounded-full" />}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-sm leading-tight mb-1">{patent.title}</h3>
                        <p className="text-xs text-slate-500 font-mono">{patent.id}</p>
                        <p className="text-xs text-slate-400 line-clamp-2 mt-2">{patent.abstract}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Visualization */}
        <div className="lg:col-span-8 space-y-6">
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 min-h-[600px] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-500" />
                Technical Diagram
              </h2>
              {diagramCode && (
                <div className="flex items-center gap-2">
                   <span className="text-xs text-slate-400 px-2 py-1 bg-slate-100 rounded-md font-mono">
                    {privacyMode ? "Gemma Engine" : "Gemini Engine"}
                   </span>
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col items-center justify-center">
              {isSynthesizing ? (
                <div className="text-center space-y-4">
                  <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto" />
                  <p className="text-slate-500 animate-pulse">Synthesizing technical architecture...</p>
                </div>
              ) : diagramCode ? (
                <Diagram code={diagramCode} id="main-diagram" />
              ) : (
                <div className="text-center max-w-sm">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Zap className="w-10 h-10 text-slate-200" />
                  </div>
                  <h3 className="text-slate-900 font-semibold mb-2">No Diagram Generated</h3>
                  <p className="text-slate-500 text-sm">
                    Select one or more patents from the search results and click "Synthesize" to generate a technical diagram.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* History / Recent Activity */}
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <History className="w-5 h-5 text-blue-500" />
              Recent Activity
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {history.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  onClick={() => restoreHistoryItem(item)}
                  className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between group cursor-pointer hover:border-blue-200 transition-all"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-700 truncate max-w-[150px]">{item.query}</p>
                    <p className="text-xs text-slate-400">
                      {item.timestamp?.toDate ? new Date(item.timestamp.toDate()).toLocaleDateString() : 'Saved just now'}
                    </p>
                    {item.mermaidCode && (
                      <p className="text-xs text-blue-600 mt-1">Diagram saved</p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
                </div>
              ))}
              {history.length === 0 && (
                <p className="text-sm text-slate-400 col-span-2 text-center py-4">No recent activity</p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
