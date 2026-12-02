import Roadmap from '../models/Roadmap.js';
import gemini from '../services/geminiService.js';
import { readMaterials } from '../utils/studyMaterials.js';
import { fail, fieldText, ownerFilter, requireItem, studyRoute } from '../utils/studyRequest.js';

const timeframes = new Set(['4 Weeks', '8 Weeks', '12 Weeks', 'Self-Paced']);
const roadmapListFields = 'title timeframe progress createdAt updatedAt';

export const generateRoadmap = studyRoute(async (req, res) => {
  const { text } = await readMaterials(req);
  if (!text) fail(400, 'Upload a syllabus or paste its text.');
  const timeframe = fieldText(req.body.timeframe, 15, 'Timeframe') || 'Self-Paced';
  if (!timeframes.has(timeframe)) fail(400, 'Choose a valid study timeframe.');
  const generated = await gemini.deconstructSyllabus(text, timeframe);
  const modules = Array.isArray(generated?.modules) ? generated.modules.slice(0, 32).flatMap((module, index) => {
    if (typeof module?.title !== 'string' || !module.title.trim() || !Array.isArray(module.tasks)) return [];
    const tasks = module.tasks.slice(0, 12).flatMap((task, taskIndex) =>
      typeof task?.name === 'string' && task.name.trim()
        ? [{ id: taskIndex + 1, name: task.name.slice(0, 500) }]
        : [],
    );
    if (!tasks.length) return [];
    return [{
      id: index + 1, title: module.title.slice(0, 160),
      description: (typeof module.description === 'string' && module.description.trim()) ? module.description.slice(0, 1500) : module.title,
      duration: (typeof module.duration === 'string' && module.duration.trim()) ? module.duration.slice(0, 100) : 'Self-paced',
      tasks,
    }];
  }) : [];
  if (!modules.length) fail(502, 'No usable roadmap was generated.');
  const title = typeof generated.title === 'string' && generated.title.trim() ? generated.title.slice(0, 150) : 'Study roadmap';
  const roadmap = await Roadmap.create({ userId: req.user.id, title, timeframe, modules });
  res.status(201).json({ success: true, roadmap });
});

export const getUserRoadmaps = studyRoute(async (req, res) => {
  const roadmaps = await Roadmap.find({ userId: req.user.id }).select(roadmapListFields).sort({ updatedAt: -1 });
  res.json({ success: true, roadmaps });
});

export const getRoadmapById = studyRoute(async (req, res) => {
  const roadmap = requireItem(await Roadmap.findOne(ownerFilter(req)), 'Roadmap not found.');
  res.json({ success: true, roadmap });
});

export const toggleRoadmapTask = studyRoute(async (req, res) => {
  const { moduleId, taskId, completed } = req.body;
  if (typeof completed !== 'boolean' || !Number.isInteger(moduleId) || !Number.isInteger(taskId)) fail(400, 'Invalid study task.');
  const filter = ownerFilter(req);
  for (let attempt = 0; attempt < 3; attempt++) {
    const roadmap = requireItem(await Roadmap.findOne(filter), 'Roadmap not found.');
    const module = roadmap.modules.find(({ id }) => id === moduleId);
    const task = requireItem(module?.tasks.find(({ id }) => id === taskId), 'Study task not found.');
    if (task.completed === completed) return res.json({ success: true, roadmap });
    task.completed = completed;
    module.completed = module.tasks.every((item) => item.completed);
    const tasks = roadmap.modules.flatMap((item) => item.tasks);
    const progress = Math.round(100 * tasks.filter((item) => item.completed).length / tasks.length);
    const updated = await Roadmap.findOneAndUpdate({ ...filter, __v: roadmap.__v }, {
      $set: { modules: roadmap.toObject().modules, progress }, $inc: { __v: 1 },
    }, { new: true });
    if (updated) return res.json({ success: true, roadmap: updated });
  }
  fail(409, 'This roadmap changed. Reload it and try again.');
});

export const deleteRoadmap = studyRoute(async (req, res) => {
  requireItem(await Roadmap.findOneAndDelete(ownerFilter(req)), 'Roadmap not found.');
  res.json({ success: true });
});
