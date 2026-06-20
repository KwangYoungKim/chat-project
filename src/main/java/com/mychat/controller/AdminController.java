package com.mychat.controller;

import java.util.List;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import com.mychat.domain.ChatUser;
import com.mychat.repository.*;

import lombok.RequiredArgsConstructor;

@Controller
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserRepository userRepository;
    private final ChatRoomRepository chatRoomRepository;
    private final ChatParticipantRepository chatParticipantRepository;
    private final ChatMessageRepository chatMessageRepository;

    // 사용자 목록
    @GetMapping("/users")
    public String userList(Model model) {

        List<ChatUser> users = userRepository.findAll();
        model.addAttribute("users", users);

        return "admin/userList";
    }

    // 사용자 승인
    @PostMapping("/approve/{id}")
    public String approveUser(@PathVariable Long id) {

        userRepository.findById(id).ifPresent(user -> {
            user.setEnabled(true);
            userRepository.save(user);
        });

        return "redirect:/admin/users";
    }

    // 채팅방 초기화
    @PostMapping("/rooms/clear")
    @ResponseBody
    public String clearRooms() {

        chatParticipantRepository.deleteAll();
        chatMessageRepository.deleteAll();
        chatRoomRepository.deleteAll();

        return "채팅방 초기화 완료";
    }
}