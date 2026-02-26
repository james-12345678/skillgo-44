import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Briefcase, Target, Clock, Trophy, Lightbulb, Mail, Calendar, Search, GraduationCap, Share2, Copy, MessageSquare, Check } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { ALL_COUNTRIES } from "@/lib/countries";
import { toast } from "@/hooks/use-toast";
import BackButton from "@/components/BackButton";

interface Education {
  id: string;
  educationId: string;
  educationLevel: string | number;
  startDate: string;
  endDate: string;
  description: string;
}

interface WorkExperience {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description: string;
}

interface EnumOption {
  id: string;
  name: string;
}

const Portfolio = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [showDetailedInfo, setShowDetailedInfo] = useState<number | null>(null);
  const [searchYear, setSearchYear] = useState("");
  const [currentTab, setCurrentTab] = useState("projects");

  // Education & Experience State
  const [educations, setEducations] = useState<Education[]>([]);
  const [educationLevels, setEducationLevels] = useState<EnumOption[]>([]);
  const [experiences, setExperiences] = useState<WorkExperience[]>([]);
  const [loadingEdu, setLoadingEdu] = useState(true);
  const [loadingExp, setLoadingExp] = useState(true);

  // Projects State
  const [realProjects, setRealProjects] = useState<any[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  // Share & Feedback State
  const [shareLink, setShareLink] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [countries, setCountries] = useState<EnumOption[]>(ALL_COUNTRIES);
  const [copied, setCopied] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Auto-expand project based on URL parameters
  useEffect(() => {
    const projectId = searchParams.get("project");
    const expand = searchParams.get("expand");
    const tab = searchParams.get("tab");

    if (tab) {
      setCurrentTab(tab);
    }

    if (projectId) {
      const id = parseInt(projectId, 10);
      setSelectedProjectId(id);
      if (expand === "true") {
        setShowDetailedInfo(id);
      }
    }
  }, [searchParams]);

  // Fetch Education Data
  useEffect(() => {
    const fetchEducationData = async () => {
      try {
        setLoadingEdu(true);
        // 1. Fetch Levels
        const levelsRes = await apiFetch("/api/enums/all-enums");
        if (levelsRes.ok) {
          const levelsData = await levelsRes.json();
          let items: any[] = [];
          if (Array.isArray(levelsData)) items = levelsData;
          else if (levelsData?.EducationLevel) items = levelsData.EducationLevel;
          else if (levelsData?.data?.EducationLevel) items = levelsData.data.EducationLevel;

          const transformedLevels = items.map((item: any) => ({
            id: item.key !== undefined ? String(item.key) : String(item.id || item.keyId || ""),
            name: item.value || item.name || item.educationLevelName || "",
          })).filter(item => item.id && item.name);

          // Deduplicate levels by ID
          const uniqueLevels = Array.from(new Map(transformedLevels.map(l => [l.id, l])).values());
          setEducationLevels(uniqueLevels);
        }

        // 2. Fetch Education List
        const listRes = await apiFetch("/api/Users/Education/all-education");
        if (listRes.ok) {
          const data = await listRes.json();
          const items = Array.isArray(data) ? data : data.data || [];

          const fullEducations = await Promise.all(
            items.map(async (item: any) => {
              const eduId = item.id || item.educationId || item.educationLevelId || item.EducationId;
              try {
                const res = await apiFetch(`/api/Users/Education/${eduId}`);
                if (res.ok) {
                  const fullRecord = await res.json();
                  return {
                    ...fullRecord,
                    id: eduId,
                    educationId: eduId,
                    educationLevel: fullRecord.educationLevel ?? fullRecord.EducationLevel,
                    startDate: fullRecord.startDate ?? fullRecord.StartDate,
                    endDate: fullRecord.endDate ?? fullRecord.EndDate,
                    description: fullRecord.description ?? fullRecord.Description,
                  };
                }
                return {
                  ...item,
                  id: eduId,
                  educationId: eduId,
                  educationLevel: item.educationLevel ?? item.EducationLevel,
                  startDate: item.startDate ?? item.StartDate,
                  endDate: item.endDate ?? item.EndDate,
                  description: item.description ?? item.Description,
                };
              } catch {
                return { ...item, id: eduId, educationId: eduId };
              }
            })
          );
          setEducations(fullEducations);
        }
      } catch (error) {
        console.error("Error fetching education:", error);
      } finally {
        setLoadingEdu(false);
      }
    };

    fetchEducationData();
  }, []);

  // Fetch Countries for Feedback
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await apiFetch("/api/enums/all-enums");
        if (res.ok) {
          const apiResponse = await res.json();
          const data = apiResponse.data || apiResponse;
          if (Array.isArray(data.Country)) {
            const transformedCountries = data.Country.map((item: any) => ({
              id: String(item.key),
              name: item.value,
            }));

            // Merge with ALL_COUNTRIES, preferring API data for same names to keep IDs consistent
            setCountries(prev => {
              const countryMap = new Map<string, EnumOption>();

              // Seed with hardcoded list
              ALL_COUNTRIES.forEach(c => countryMap.set(c.name.toLowerCase(), c));

              // Overwrite/Add with API data
              transformedCountries.forEach(apiCountry => {
                if (apiCountry.id && apiCountry.id !== "undefined" && apiCountry.name) {
                  countryMap.set(apiCountry.name.toLowerCase(), apiCountry);
                }
              });

              // Ensure ID uniqueness
              const idMap = new Map<string, EnumOption>();
              Array.from(countryMap.values()).forEach(c => {
                idMap.set(c.id, c);
              });

              return Array.from(idMap.values()).sort((a, b) => a.name.localeCompare(b.name));
            });
          }
        }
      } catch (error) {
        console.error("Error fetching countries:", error);
      }
    };
    fetchCountries();
  }, []);

  // Fetch Experience Data
  useEffect(() => {
    const fetchExperiences = async () => {
      try {
        setLoadingExp(true);
        const res = await apiFetch("/api/Users/WorkExperience/all-work-experiences");
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : data.data || [];
          const itemsWithIds = items.map((item: any) => ({
            ...item,
            id: item.id || item.workExperienceId || item.experienceId || item.WorkExperienceId,
            company: item.company || item.Company,
            role: item.role || item.Role,
            startDate: item.startDate || item.StartDate,
            endDate: item.endDate || item.EndDate,
            description: item.description || item.Description,
          }));
          setExperiences(itemsWithIds);
        }
      } catch (error) {
        console.error("Error fetching experiences:", error);
      } finally {
        setLoadingExp(false);
      }
    };

    fetchExperiences();
  }, []);

  // Fetch Projects Data
  const fetchProjects = async () => {
    try {
      setLoadingProjects(true);
      const res = await apiFetch("https://skillgo.africa/staging/api/projects");
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : data.data || [];

        // Map API data to UI structure
        const mappedProjects = items.map((item: any) => {
          const createdDate = item.createdDate || item.CreatedDate || new Date().toISOString();
          const year = new Date(createdDate).getFullYear().toString();

          return {
            id: item.id || item.ProjectId || Math.random(),
            title: item.name || item.Name || "Untitled Project",
            year: year,
            description: item.goal || item.Goal || "Project",
            goal: item.goal || item.Goal || "Not specified",
            duration: item.duration || item.Duration || "Not specified",
            attainedResults: "Project verification and analysis in progress. Detailed results will be available once the audit is complete.",
            pillars: null, // Real projects might not have pillars yet
            link: item.link || item.Link,
          };
        });

        setRealProjects(mappedProjects);
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoadingProjects(false);
    }
  };

  // Fetch Projects Data on tab change
  useEffect(() => {
    if (currentTab === "projects") {
      fetchProjects();
    }
  }, [currentTab]);

  const filteredProjects = useMemo(() => {
    if (!searchYear) return realProjects;
    return realProjects.filter(p => p.year.includes(searchYear));
  }, [realProjects, searchYear]);

  const selectedProject = filteredProjects.find(p => p.id === selectedProjectId);

  const toggleProject = (projectId: number) => {
    if (selectedProjectId === projectId) {
      setSelectedProjectId(null);
      setShowDetailedInfo(null);
    } else {
      setSelectedProjectId(projectId);
      setShowDetailedInfo(null);
    }
  };

  const toggleDetails = (projectId: number) => {
    setShowDetailedInfo(showDetailedInfo === projectId ? null : projectId);
  };

  const handleGenerateLink = () => {
    const dummyLink = `https://skillgo.app/portfolio/${user?.id || 'demo-user'}`;
    setShareLink(dummyLink);
    toast({
      title: "Link Generated!",
      description: "You can now copy your public portfolio link.",
    });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareLink);
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Portfolio link copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeedbackSubmit = async () => {
    if (!feedbackText.trim() || !selectedCountry) return;

    setIsSubmittingFeedback(true);
    try {
      const response = await apiFetch("api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country: parseInt(selectedCountry, 10),
          message: feedbackText.trim(),
        }),
      });

      if (response.ok) {
        toast({
          title: "Feedback Sent",
          description: "Thank you for helping us improve SkillGo!",
        });
        setFeedbackText("");
        setSelectedCountry("");
        setShowFeedback(false);
      } else {
        throw new Error("Failed to submit feedback");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send feedback. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-500 font-poppins overflow-x-hidden">
      <div className="flex items-center gap-4 mb-2 -ml-2">
        <BackButton fallbackPath="/forensic-app" />
      </div>
      <Tabs value={currentTab} onValueChange={setCurrentTab} className="w-full">
        <div className="space-y-2">
          {/* Filter and Project List Area */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-100 pb-4">
            <div className="flex flex-col md:flex-row md:items-center gap-6 w-full">
              <div
                className="flex items-center gap-2 cursor-pointer group shrink-0"
                onClick={() => {
                  setCurrentTab("projects");
                  fetchProjects();
                }}
              >
                <Briefcase className={`h-6 w-6 transition-colors ${currentTab === "projects" ? "text-logo-gold" : "text-slate-400 group-hover:text-logo-gold"}`} />
                <h2 className={`text-xl font-bold transition-colors font-poppins ${currentTab === "projects" ? "text-slate-900" : "text-slate-500 group-hover:text-slate-900"}`}>
                  My Projects
                </h2>
              </div>

              <div className="flex-1 flex justify-center w-full">
                <TabsList className="bg-slate-50/50 p-1 border border-slate-100 rounded-xl h-auto flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  <TabsTrigger
                    value="education"
                    className="text-sm font-bold data-[state=active]:bg-white data-[state=active]:text-logo-gold data-[state=active]:shadow-sm rounded-lg transition-all h-10 px-4 w-full sm:w-auto"
                  >
                    Education
                  </TabsTrigger>
                  <TabsTrigger
                    value="experience"
                    className="text-sm font-bold data-[state=active]:bg-white data-[state=active]:text-logo-gold data-[state=active]:shadow-sm rounded-lg transition-all h-10 px-4 w-full sm:w-auto"
                  >
                    Experience
                  </TabsTrigger>
                  <TabsTrigger
                    value="share"
                    className="text-sm font-bold data-[state=active]:bg-white data-[state=active]:text-logo-gold data-[state=active]:shadow-sm rounded-lg transition-all h-10 px-4 w-full sm:w-auto"
                  >
                    Share
                  </TabsTrigger>
                  <TabsTrigger
                    value="feedback"
                    className="text-sm font-bold data-[state=active]:bg-white data-[state=active]:text-logo-gold data-[state=active]:shadow-sm rounded-lg transition-all h-10 px-4 w-full sm:w-auto"
                  >
                    Give Feedback
                  </TabsTrigger>
                </TabsList>
              </div>

              <div className="w-full md:w-48 shrink-0">
                {currentTab === "projects" && (
                  <div className="relative animate-in fade-in duration-300">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="text"
                      placeholder="Filter by year..."
                      value={searchYear}
                      onChange={(e) => setSearchYear(e.target.value)}
                      className="pl-10 h-10 text-sm border-slate-200 focus:ring-logo-gold focus:border-logo-gold rounded-xl bg-slate-50/50 font-medium font-poppins"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <TabsContent value="projects" className="mt-0 space-y-4 animate-in fade-in duration-300">
            {loadingProjects ? (
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-2 border-logo-gold border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="text-center py-20 bg-slate-50/30 border-2 border-dashed border-slate-100 rounded-3xl mx-auto max-w-3xl">
                <Briefcase className="h-10 w-10 text-slate-200 mx-auto mb-4" />
                <h3 className="text-slate-900 font-bold mb-1">No projects found</h3>
                <p className="text-slate-400 text-sm max-w-xs mx-auto">
                  {searchYear ? `No projects found for the year ${searchYear}.` : "Start your journey by adding your first project in the Workbench."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 max-w-3xl mx-auto">
                {filteredProjects.map((project) => (
                  <Card key={project.id} className="border-slate-100 shadow-sm overflow-hidden transition-all duration-300 font-poppins">
                    <CardHeader className="bg-slate-50/30 border-b border-slate-50 py-3 px-5 flex flex-row items-center justify-between">
                      <div className="space-y-1">
                        <CardTitle className="text-sm font-normal text-slate-900 leading-tight font-poppins">
                          {project.title}
                        </CardTitle>
                        <p className="text-xs font-medium text-logo-gold italic font-poppins">
                          "{project.description}"
                        </p>
                      </div>
                      <button
                        onClick={() => toggleProject(project.id)}
                        className="text-xs font-bold text-logo-gold hover:text-logo-gold/80 transition-colors px-3 py-1.5 rounded-lg border border-logo-gold/20 hover:bg-logo-gold/5"
                      >
                        {selectedProjectId === project.id ? "Hide Details" : "How I did it"}
                      </button>
                    </CardHeader>

                    {selectedProjectId === project.id && (
                      <CardContent className="p-0 animate-in slide-in-from-top-2 duration-300">
                        <div className="divide-y divide-slate-50">
                          {/* Results and Thought Process Row - Side by Side */}
                          <div className="grid grid-cols-1 md:grid-cols-2">
                            <div className="flex flex-col border-b md:border-b-0 md:border-r border-slate-50 h-full">
                              <div className="py-2 px-5 bg-slate-50/20 border-b border-slate-50">
                                <div className="flex items-center gap-1.5 text-slate-900">
                                  <Trophy className="h-3.5 w-3.5 text-amber-600" />
                                  <span className="text-xs font-bold text-slate-900 font-poppins">Results</span>
                                </div>
                              </div>
                              <div className="py-3 px-5 flex-1">
                                <p className="text-xs text-slate-800 leading-loose font-normal font-poppins">
                                  {project.attainedResults}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-col h-full">
                              <div className="py-2 px-5 bg-slate-50/20 border-b border-slate-50">
                                <div className="flex items-center gap-1.5 text-slate-900">
                                  <Lightbulb className="h-3.5 w-3.5 text-logo-gold" />
                                  <span className="text-xs font-bold text-slate-900 font-poppins">Thought Process & Pillars</span>
                                </div>
                              </div>
                              <div className="py-4 px-5 flex-1 space-y-6">
                                {project.pillars ? (
                                  <div className="grid grid-cols-1 gap-6">
                                    {project.pillars.map((pillar: any, idx: number) => (
                                      <div key={idx} className="space-y-3">
                                        <div className="flex items-center justify-between">
                                          <h4 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                                            {pillar.title}
                                          </h4>
                                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            pillar.stats >= 75 ? 'bg-green-100 text-green-700' :
                                            pillar.stats >= 50 ? 'bg-blue-100 text-blue-700' :
                                            pillar.stats >= 25 ? 'bg-yellow-100 text-yellow-700' :
                                            'bg-slate-100 text-slate-700'
                                          }`}>
                                            {pillar.stats}%
                                          </span>
                                        </div>
                                        {showDetailedInfo === project.id && (
                                          <div className="grid grid-cols-1 gap-2.5 pl-2 border-l-2 border-slate-100 animate-in fade-in slide-in-from-top-1 duration-300">
                                            {pillar.details.map((detail: any, dIdx: number) => (
                                              <div key={dIdx} className="space-y-0.5">
                                                <p className="text-[10px] font-bold text-logo-gold/80 italic">
                                                  {detail.label}:
                                                </p>
                                                <p className="text-[11px] text-slate-700 leading-relaxed">
                                                  {detail.content}
                                                </p>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-800 leading-loose font-normal font-poppins">
                                    Analysis of the project's impact and methodology is currently being generated. Verification is in progress.
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* View Details Toggle */}
                          <div className="py-3 px-5 flex justify-center bg-slate-50/10">
                            <button
                              onClick={() => toggleDetails(project.id)}
                              className="text-xs font-bold text-logo-gold hover:text-logo-gold/80 flex items-center gap-1 transition-colors"
                            >
                              {showDetailedInfo === project.id ? (
                                <>Hide Details</>
                              ) : (
                                <>View Details</>
                              )}
                            </button>
                          </div>

                          {showDetailedInfo === project.id && (
                            <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                              {/* Goal Row */}
                              <div className="grid grid-cols-1 md:grid-cols-12 items-center border-t border-slate-50">
                                <div className="py-2.5 pl-5 pr-2 bg-slate-50/20 md:border-r border-slate-50 h-full flex items-center md:col-span-3">
                                  <div className="flex items-center gap-1.5 text-slate-900">
                                    <Target className="h-3.5 w-3.5 text-amber-600" />
                                    <span className="text-xs font-bold text-slate-900 font-poppins">Goal</span>
                                  </div>
                                </div>
                                <div className="py-2.5 pl-3 pr-5 md:col-span-9">
                                  <p className="text-xs text-slate-800 font-normal leading-relaxed font-poppins">
                                    {project.goal}
                                  </p>
                                </div>
                              </div>

                              {/* Duration Row */}
                              <div className="grid grid-cols-1 md:grid-cols-12 items-center border-t border-slate-50">
                                <div className="py-2.5 pl-5 pr-2 bg-slate-50/20 md:border-r border-slate-50 h-full flex items-center md:col-span-3">
                                  <div className="flex items-center gap-1.5 text-slate-900">
                                    <Clock className="h-3.5 w-3.5 text-logo-gold" />
                                    <span className="text-xs font-bold text-slate-900 font-poppins">Duration</span>
                                  </div>
                                </div>
                                <div className="py-2.5 pl-3 pr-5 md:col-span-9">
                                  <p className="text-xs text-slate-800 font-normal leading-relaxed font-poppins">
                                    {project.duration}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="education" className="mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {loadingEdu ? (
              <div className="flex justify-center py-12">
                <div className="w-6 h-6 border-2 border-logo-gold border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : educations.length === 0 ? (
              <p className="text-sm text-slate-400 italic text-center py-8">No education records found.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {educations.map((edu) => {
                  const levelName = educationLevels.find(l => String(l.id) === String(edu.educationLevel))?.name || "Education Level";
                  return (
                    <Card key={edu.id} className="border-slate-100 shadow-sm hover:border-slate-200 transition-colors">
                      <CardHeader className="pb-2 pt-4 px-4">
                        <CardTitle className="text-sm font-bold text-slate-900">{levelName}</CardTitle>
                        <div className="flex items-center text-[10px] font-bold text-logo-gold uppercase tracking-wider">
                          <Calendar className="h-3 w-3 mr-1" />
                          {new Date(edu.startDate).getFullYear()} — {new Date(edu.endDate).getFullYear()}
                        </div>
                      </CardHeader>
                      <CardContent className="px-4 pb-4">
                        <p className="text-xs text-slate-600 leading-relaxed">{edu.description}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="experience" className="mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {loadingExp ? (
              <div className="flex justify-center py-12">
                <div className="w-6 h-6 border-2 border-logo-gold border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : experiences.length === 0 ? (
              <p className="text-sm text-slate-400 italic text-center py-8">No experience records found.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {experiences.map((exp) => (
                  <Card key={exp.id} className="border-slate-100 shadow-sm hover:border-slate-200 transition-colors">
                    <CardHeader className="pb-2 pt-4 px-4">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-sm font-bold text-slate-900">{exp.role}</CardTitle>
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                          {exp.startDate ? new Date(exp.startDate).getFullYear() : ""} — {exp.endDate ? new Date(exp.endDate).getFullYear() : ""}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-logo-gold">{exp.company}</p>
                    </CardHeader>
                    <CardContent className="px-4 pb-4">
                      <p className="text-xs text-slate-600 leading-relaxed">{exp.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="share" className="mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="max-w-3xl mx-auto space-y-6">
              <Card className="border-slate-100 shadow-sm overflow-hidden">
                <CardHeader className="text-center pb-2 pt-8">
                  <CardTitle className="text-xl font-bold text-slate-900">Share Your Portfolio</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center p-8 space-y-6">
                  <div className="p-4 bg-slate-50 rounded-full">
                    <Share2 className="h-12 w-12 text-logo-gold" />
                  </div>
                  <p className="text-slate-600 text-center max-w-md">
                    Generate a public link to share your verified projects, education, and experience with recruiters and mentors.
                  </p>

                  {!shareLink ? (
                    <Button
                      onClick={handleGenerateLink}
                      className="bg-logo-gold hover:bg-logo-gold/90 px-8 py-6 text-base font-semibold"
                    >
                      Generate Share Link
                    </Button>
                  ) : (
                    <div className="w-full max-w-md space-y-4 animate-in fade-in zoom-in duration-300">
                      <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <Input
                          readOnly
                          value={shareLink}
                          className="bg-transparent border-none focus-visible:ring-0 h-8 text-sm text-slate-600 font-medium"
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={handleCopyLink}
                          className="h-8 w-8 p-0 text-logo-gold hover:text-logo-gold/80 hover:bg-logo-gold/5"
                        >
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <p className="text-[10px] text-center text-slate-400 font-medium uppercase tracking-wider">
                        Link is active and ready to share
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="feedback" className="mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Feedback Section */}
              <div className="flex flex-col items-center">
                <Card className="w-full border-slate-100 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-logo-gold" />
                      We Value Your Feedback
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Your Country
                      </label>
                      <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                        <SelectTrigger className="w-full bg-slate-50/50 border-slate-200 focus:ring-logo-gold focus:border-logo-gold rounded-xl">
                          <SelectValue placeholder="Select your country" />
                        </SelectTrigger>
                        <SelectContent>
                          {countries.map((country) => (
                            <SelectItem key={country.id} value={country.id}>
                              {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Your Message
                      </label>
                      <Textarea
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        placeholder="Please provide your feedback here..."
                        className="min-h-[120px] bg-slate-50/50 border-slate-200 focus:ring-logo-gold focus:border-logo-gold rounded-xl text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCurrentTab("projects")}
                        disabled={isSubmittingFeedback}
                        className="text-slate-500 font-bold"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleFeedbackSubmit}
                        disabled={!feedbackText.trim() || !selectedCountry || isSubmittingFeedback}
                        className="bg-logo-gold hover:bg-logo-gold/90 font-bold"
                      >
                        {isSubmittingFeedback ? "Submitting..." : "Submit Feedback"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default Portfolio;
