package com.mychat.controller;

import com.mychat.service.UserService;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;

@Controller
public class UserController {

	private final UserService userService;

	public UserController(UserService userService) {
		this.userService = userService;
	}

	// 회원가입 페이지 이동
	@GetMapping("/signup")
	public String signupForm() {
		return "signup"; // signup.html을 찾음
	}

	@GetMapping("/login")
	public String loginForm() {
		return "login"; // templates/login.html을 반환
	}

	// 회원가입 처리
	@PostMapping("/signup")
	public String signup(@RequestParam String username, @RequestParam String password, @RequestParam String nickname) {
		userService.register(username, password, nickname);
		return "redirect:/login"; // 가입 후 로그인 페이지로 이동
	}
}