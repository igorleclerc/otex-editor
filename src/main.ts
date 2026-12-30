import { mount } from 'svelte'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/400.css'
import 'mathlive/fonts.css'
import 'mathlive/static.css'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/print.css'
import App from './App.svelte'

export default mount(App, { target: document.getElementById('app')! })
