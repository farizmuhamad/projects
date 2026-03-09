const taskInput = document.getElementById("taskInput");
const addTaskBtn = document.getElementById("addTask");
const taskList = document.getElementById("taskList");
const priorityInput = document.getElementById("priorityInput");
const dateInput = document.getElementById("dateInput");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const totalTasksEl = document.getElementById("totalTasks");
const completedTasksEl = document.getElementById("completedTasks");
const pendingTasksEl = document.getElementById("pendingTasks");

const searchInput = document.getElementById("searchInput");
searchInput.addEventListener("input", renderTasks);


if(localStorage.getItem("darkMode") === "true"){
document.body.classList.add("dark");
}
const darkToggle = document.getElementById("darkModeToggle");
darkToggle.addEventListener("click", ()=>{
document.body.classList.toggle("dark");
const mode = document.body.classList.contains("dark");
localStorage.setItem("darkMode", mode);
});


let currentFilter = "all";
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];

addTaskBtn.addEventListener("click", addTask);
/* Add Task */
function addTask(){

const text = taskInput.value;

if(text === "") return;

const task = {
text:text,
completed:false,
priority:priorityInput.value,
date:dateInput.value
};

tasks.push(task);

saveTasks();
renderTasks();

taskInput.value="";
dateInput.value="";
}
/* Render Tasks */
function renderTasks(){

taskList.innerHTML="";

tasks.forEach((task,index)=>{

if(currentFilter === "completed" && !task.completed) return;
if(currentFilter === "pending" && task.completed) return;

const searchText = searchInput.value.toLowerCase();

if(!task.text.toLowerCase().includes(searchText)) return;

const li=document.createElement("li");
li.setAttribute("draggable","true");

li.innerHTML=`

<div class="task-left">

<input type="checkbox" ${task.completed ? "checked":""}
onclick="toggleTask(${index})">

<div>

<span class="${task.completed ? "completed":""}">
${task.text}
</span>

<div class="priority-${task.priority || "medium"}">
${(task.priority || "medium").toUpperCase()}
</div>

<small>${task.date || ""}</small>

</div>

</div>

<button class="delete-btn"
onclick="deleteTask(${index})">X</button>

`;

taskList.appendChild(li);

});

updateProgress();

}
/* Update Progress */
function updateProgress(){

const total = tasks.length;

const completed = tasks.filter(task => task.completed).length;

const percent = total === 0 ? 0 : Math.round((completed/total)*100);

progressFill.style.width = percent + "%";

progressText.innerText = "Progress " + percent + "%";

}
/* Update Task Counts */
function updateStats(){

const total = tasks.length;

const completed = tasks.filter(task => task.completed).length;

const pending = total - completed;

totalTasksEl.innerText = total;

completedTasksEl.innerText = completed;

pendingTasksEl.innerText = pending;

}
updateStats();

/* Toggle Task */
function toggleTask(index){

tasks[index].completed = !tasks[index].completed;

saveTasks();
renderTasks();

}
/* Delete Task */
function deleteTask(index){

tasks.splice(index,1);

saveTasks();
renderTasks();

}
/* Save Tasks */
function saveTasks(){

localStorage.setItem("tasks",JSON.stringify(tasks));

}

renderTasks();
/* Filter Tasks */
function filterTasks(type){

currentFilter = type;

renderTasks();

}
/* Drag and Drop */
let dragIndex;

document.addEventListener("dragstart",(e)=>{

dragIndex=[...taskList.children].indexOf(e.target);

});

document.addEventListener("dragover",(e)=>{

e.preventDefault();

});

document.addEventListener("drop",(e)=>{

const dropIndex=[...taskList.children].indexOf(e.target.closest("li"));

if(dropIndex===-1) return;

const draggedTask=tasks.splice(dragIndex,1)[0];

tasks.splice(dropIndex,0,draggedTask);

saveTasks();
renderTasks();

});