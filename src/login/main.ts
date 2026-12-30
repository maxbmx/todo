import { mount } from "svelte";
import "../ui/styles.css";
import Login from "../ui/Login.svelte";

export default mount(Login, { target: document.getElementById("app")! });
